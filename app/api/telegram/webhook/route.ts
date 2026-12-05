import { timingSafeEqual } from 'node:crypto'
import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object'
}

function hasValidSecret(request: Request, expectedSecret: string) {
  const supplied = request.headers.get('x-telegram-bot-api-secret-token') ?? ''
  const expectedBuffer = Buffer.from(expectedSecret)
  const suppliedBuffer = Buffer.from(supplied)
  return expectedBuffer.length > 0 && expectedBuffer.length === suppliedBuffer.length && timingSafeEqual(expectedBuffer, suppliedBuffer)
}

async function telegramRequest(token: string, method: string, body: Record<string, unknown>) {
  return fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(8000),
    cache: 'no-store',
  })
}

export async function POST(request: Request) {
  const webhookSecret = process.env.TELEGRAM_WEBHOOK_SECRET?.trim()
  const botToken = process.env.TELEGRAM_BOT_TOKEN?.trim()
  const targetChatId = process.env.TELEGRAM_SUPPORT_CHAT_ID?.trim()
  if (!webhookSecret || !botToken || !targetChatId) return NextResponse.json({ error: 'Telegram webhook is not configured.' }, { status: 503 })
  if (!hasValidSecret(request, webhookSecret)) return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 })

  let update: unknown
  try {
    update = await request.json()
  } catch (error) {
    if (error instanceof SyntaxError) return NextResponse.json({ error: 'Invalid update.' }, { status: 400 })
    throw error
  }
  if (!isRecord(update) || !isRecord(update.callback_query)) return NextResponse.json({ ok: true })

  const callback = update.callback_query
  const sender = isRecord(callback.from) ? callback.from : null
  const message = isRecord(callback.message) ? callback.message : null
  const chat = message && isRecord(message.chat) ? message.chat : null
  const callbackId = typeof callback.id === 'string' ? callback.id : ''
  const callbackData = typeof callback.data === 'string' ? callback.data : ''
  const senderId = sender && typeof sender.id === 'number' && Number.isSafeInteger(sender.id) ? String(sender.id) : ''
  const chatId = chat && (typeof chat.id === 'number' || typeof chat.id === 'string') ? String(chat.id) : ''
  const messageId = message && typeof message.message_id === 'number' ? message.message_id : null

  if (!callbackId || chatId !== targetChatId || senderId !== targetChatId) return NextResponse.json({ ok: true })
  const match = callbackData.match(/^accept:([0-9a-f-]{36})$/i)
  if (!match || !uuidPattern.test(match[1])) {
    await telegramRequest(botToken, 'answerCallbackQuery', { callback_query_id: callbackId, text: 'Invalid support request.' })
    return NextResponse.json({ ok: true })
  }

  const requestId = match[1]
  const admin = createAdminClient()
  const { data: accepted, error } = await admin.from('support_requests')
    .update({ status: 'accepted', accepted_at: new Date().toISOString(), accepted_by_telegram_id: senderId, updated_at: new Date().toISOString() })
    .eq('id', requestId)
    .eq('status', 'pending')
    .select('id')
    .maybeSingle()
  if (error) return NextResponse.json({ error: 'Could not accept support request.' }, { status: 500 })

  const answerText = accepted ? 'Support request accepted.' : 'This request was already accepted or is unavailable.'
  await telegramRequest(botToken, 'answerCallbackQuery', { callback_query_id: callbackId, text: answerText })
  if (accepted && messageId !== null) {
    await telegramRequest(botToken, 'editMessageText', {
      chat_id: targetChatId,
      message_id: messageId,
      text: `Support request accepted\nReference: ${requestId}\nOpen Admin → Support inbox to view the user’s details.`,
    })
  }
  return NextResponse.json({ ok: true })
}
