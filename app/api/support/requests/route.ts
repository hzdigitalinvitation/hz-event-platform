import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/gi
const maxMessageLength = 2000

export async function POST(request: Request) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Sign in before sending a support request.' }, { status: 401 })

  let body: unknown
  try {
    body = await request.json()
  } catch (error) {
    if (error instanceof SyntaxError) return NextResponse.json({ error: 'The support request is invalid.' }, { status: 400 })
    throw error
  }
  if (!body || typeof body !== 'object' || !('consent' in body) || body.consent !== true || !('message' in body) || typeof body.message !== 'string') {
    return NextResponse.json({ error: 'Confirm that you want to send your support request.' }, { status: 400 })
  }

  const message = body.message.trim().slice(0, maxMessageLength).replace(uuidPattern, '[ticket code removed]')
  if (!message) return NextResponse.json({ error: 'Add a message before sending your request.' }, { status: 400 })

  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('email, display_name')
    .eq('id', user.id)
    .maybeSingle()
  if (profileError) return NextResponse.json({ error: 'We could not load your registered email.' }, { status: 500 })
  if (!profile?.email) return NextResponse.json({ error: 'Your account does not have a registered email address.' }, { status: 400 })

  const admin = createAdminClient()
  const recentCutoff = new Date(Date.now() - 10 * 60 * 1000).toISOString()
  const { count, error: limitError } = await admin
    .from('support_requests')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', user.id)
    .gte('created_at', recentCutoff)
  if (limitError) return NextResponse.json({ error: 'We could not submit your support request.' }, { status: 500 })
  if ((count ?? 0) >= 5) return NextResponse.json({ error: 'You have sent several requests recently. Please try again in a few minutes.' }, { status: 429 })

  const { data: existingRequest, error: existingError } = await admin
    .from('support_requests')
    .select('id, telegram_notification_claimed_at, telegram_notified_at')
    .eq('user_id', user.id)
    .eq('status', 'pending')
    .maybeSingle()
  if (existingError) return NextResponse.json({ error: 'We could not load your pending support request.' }, { status: 500 })

  let supportRequest = existingRequest
  if (supportRequest) {
    const { error: updateError } = await admin.from('support_requests').update({
      email: profile.email,
      display_name: profile.display_name,
      message,
      updated_at: new Date().toISOString(),
    }).eq('id', supportRequest.id).eq('status', 'pending')
    if (updateError) return NextResponse.json({ error: 'We could not update your support request.' }, { status: 500 })
  } else {
    const { data: createdRequest, error: insertError } = await admin
      .from('support_requests')
      .insert({
        user_id: user.id,
        email: profile.email,
        display_name: profile.display_name,
        message,
      })
      .select('id, telegram_notification_claimed_at, telegram_notified_at')
      .single()
    if (insertError?.code === '23505') {
      const { data: racedRequest, error: raceError } = await admin
        .from('support_requests')
        .select('id, telegram_notification_claimed_at, telegram_notified_at')
        .eq('user_id', user.id)
        .eq('status', 'pending')
        .maybeSingle()
      if (raceError || !racedRequest) return NextResponse.json({ error: 'We could not save your support request. Please try again.' }, { status: 500 })
      const { error: updateError } = await admin.from('support_requests').update({
        email: profile.email,
        display_name: profile.display_name,
        message,
        updated_at: new Date().toISOString(),
      }).eq('id', racedRequest.id).eq('status', 'pending')
      if (updateError) return NextResponse.json({ error: 'We could not update your support request.' }, { status: 500 })
      supportRequest = racedRequest
    } else if (insertError || !createdRequest) {
      return NextResponse.json({ error: 'We could not save your support request. Please try again.' }, { status: 500 })
    } else {
      supportRequest = createdRequest
    }
  }

  const botToken = process.env.TELEGRAM_BOT_TOKEN?.trim()
  const targetChatId = process.env.TELEGRAM_SUPPORT_CHAT_ID?.trim()
  let notificationState: 'sent' | 'already_sent' | 'already_attempted' | 'not_configured' | 'failed' = 'not_configured'
  if (supportRequest.telegram_notified_at) {
    notificationState = 'already_sent'
  } else if (supportRequest.telegram_notification_claimed_at) {
    notificationState = 'already_attempted'
  } else if (botToken && targetChatId) {
    const claimedAt = new Date().toISOString()
    const { data: claim, error: claimError } = await admin.from('support_requests')
      .update({ telegram_notification_claimed_at: claimedAt, updated_at: claimedAt })
      .eq('id', supportRequest.id)
      .eq('status', 'pending')
      .is('telegram_notification_claimed_at', null)
      .select('id')
      .maybeSingle()
    if (claimError) {
      notificationState = 'failed'
    } else if (!claim) {
      const { data: latest, error: latestError } = await admin.from('support_requests')
        .select('telegram_notified_at')
        .eq('id', supportRequest.id)
        .maybeSingle()
      notificationState = latestError ? 'failed' : latest?.telegram_notified_at ? 'already_sent' : 'already_attempted'
    } else {
      try {
        const telegramResponse = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            chat_id: targetChatId,
            text: `New HZ Events support request\nReference: ${supportRequest.id}`,
            reply_markup: {
              inline_keyboard: [[{ text: 'Accept request', callback_data: `accept:${supportRequest.id}` }]],
            },
          }),
          signal: AbortSignal.timeout(8000),
          cache: 'no-store',
        })
        if (telegramResponse.ok) {
          const telegramResult: unknown = await telegramResponse.json()
          const telegramOk = !!telegramResult && typeof telegramResult === 'object' && 'ok' in telegramResult && telegramResult.ok === true
          if (telegramOk) {
            const notifiedAt = new Date().toISOString()
            const { error: notifiedError } = await admin.from('support_requests')
              .update({ telegram_notified_at: notifiedAt, updated_at: notifiedAt })
              .eq('id', supportRequest.id)
            notificationState = notifiedError ? 'failed' : 'sent'
          } else {
            notificationState = 'already_attempted'
          }
        } else {
          notificationState = 'already_attempted'
        }
      } catch {
        notificationState = 'already_attempted'
      }
    }
  }

  return NextResponse.json({ requestId: supportRequest.id, notificationState }, { status: 201 })
}
