'use client'

import { useEffect, useRef, useState, type FormEvent } from 'react'
import Link from 'next/link'
import { LoaderCircle, MessageCircle, Send, X } from 'lucide-react'
import AppLogo from '@/components/app-logo'

type Message = { id: number; sender: 'assistant' | 'visitor'; text: string }

const starterMessage: Message = {
  id: 0,
  sender: 'assistant',
  text: 'Hi! I can help with events, invitations, guest lists, RSVPs, tickets, and check-in. What would you like to know?',
}

const quickQuestions = ['Create an event', 'Manage guest list', 'Check in a guest']
const supportRequestStorageKey = 'hz-events-active-support-request'
const supportRequestIdPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

function getAnswer(question: string): string | null {
  const text = question.toLowerCase()

  if (/\b(human|person|assistant|owner|support agent|live support|customer support|customer service|telegram)\b/.test(text) || /\b(talk|speak|connect|chat) to (someone|a person|the owner|support|you)\b/.test(text)) {
    return 'I can send a support request to the workspace owner. Your registered email and recent messages will be saved in the private owner inbox; Telegram receives only a request reference.'
  }
  if (/\b(check[\s-]?in|scan|qr|ticket)\b/.test(text)) {
    return 'Open Check-in and choose the event first. You can scan a ticket QR code or enter its ticket code manually. Tickets for a different event will be rejected.'
  }
  if (/\b(invite|invitation|publish|share)\b/.test(text)) {
    return 'Create or open your event in Events. Publish it when it is ready, then use its Invite link to share the RSVP page with guests.'
  }
  if (/\b(guest|guests|rsvp|attendee|export|search)\b/.test(text)) {
    return 'Open Guests to search RSVPs by guest or event, see each guest under their event, check ticket status, and export the guest list. Event groups show RSVP, people, and check-in totals.'
  }
  if (/\b(create|new event|event details|venue|capacity)\b/.test(text)) {
    return 'Go to Events and choose Create event. Add the event details and save it as a draft, or publish it when the invitation is ready for RSVPs.'
  }
  if (/\b(count|how many|number|total)\b/.test(text)) {
    return 'Overview shows totals across your events. Registered guests counts RSVP entries; the Guests page also shows the number of people represented by party sizes.'
  }
  if (/\b(login|log in|sign in|password|account)\b/.test(text)) {
    return 'Use the sign-in page to access your workspace. If you cannot sign in or your account is not activated, contact your workspace owner.'
  }
  if (/\b(hello|hi|hey|help|start)\b/.test(text)) {
    return 'I can help with creating events, sharing invitations, managing RSVPs, and checking in tickets. Ask me about one of those topics.'
  }

  return null
}

export default function SupportChat() {
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState('')
  const [messages, setMessages] = useState<Message[]>([starterMessage])
  const [handoffPending, setHandoffPending] = useState(false)
  const [handoffSending, setHandoffSending] = useState(false)
  const [handoffError, setHandoffError] = useState('')
  const [signInRequired, setSignInRequired] = useState(false)
  const [activeRequestId, setActiveRequestId] = useState<string | null>(null)
  const [supportStateLoaded, setSupportStateLoaded] = useState(false)
  const [statusCheckFailed, setStatusCheckFailed] = useState(false)
  const [acceptanceNotice, setAcceptanceNotice] = useState(false)
  const nextId = useRef(1)
  const inputRef = useRef<HTMLInputElement>(null)
  const messagesEndRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    window.addEventListener('keydown', closeOnEscape)
    inputRef.current?.focus()
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [open])

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [messages])

  useEffect(() => {
    try {
      const savedRequestId = window.localStorage.getItem(supportRequestStorageKey)
      if (savedRequestId && supportRequestIdPattern.test(savedRequestId)) setActiveRequestId(savedRequestId)
    } catch {
      setStatusCheckFailed(true)
    } finally {
      setSupportStateLoaded(true)
    }
  }, [])

  useEffect(() => {
    if (!supportStateLoaded) return
    try {
      if (activeRequestId) window.localStorage.setItem(supportRequestStorageKey, activeRequestId)
      else window.localStorage.removeItem(supportRequestStorageKey)
    } catch {
      setStatusCheckFailed(true)
    }
  }, [activeRequestId, supportStateLoaded])

  useEffect(() => {
    if (!activeRequestId) return
    let active = true
    let checking = false
    const checkStatus = async () => {
      if (checking) return
      checking = true
      try {
        const response = await fetch(`/api/support/requests/${encodeURIComponent(activeRequestId)}`, { cache: 'no-store' })
        if (!active) return
        if (!response.ok) {
          if (response.status === 401 || response.status === 404) setActiveRequestId(null)
          setStatusCheckFailed(true)
          return
        }
        const result: unknown = await response.json()
        if (!result || typeof result !== 'object' || !('status' in result) ||
          (result.status !== 'pending' && result.status !== 'accepted')) {
          setStatusCheckFailed(true)
          return
        }
        setStatusCheckFailed(false)
        if (result.status === 'accepted') {
          setAcceptanceNotice(true)
          const acceptedMessage: Message = {
            id: nextId.current++,
            sender: 'assistant',
            text: 'A human has accepted your request. The owner can follow up using your registered email.',
          }
          setMessages((current) => [...current, acceptedMessage])
          setActiveRequestId(null)
        }
      } catch {
        if (active) setStatusCheckFailed(true)
      } finally {
        checking = false
      }
    }
    void checkStatus()
    const interval = window.setInterval(() => { void checkStatus() }, 5000)
    return () => {
      active = false
      window.clearInterval(interval)
    }
  }, [activeRequestId])

  function sendMessage(value: string) {
    const question = value.trim()
    if (!question) return
    const answer = getAnswer(question)
    const asksForPerson = !answer ||
      /\b(human|person|assistant|owner|support agent|live support|customer support|customer service|telegram)\b/i.test(question) ||
      /\b(talk|speak|connect|chat) to (someone|a person|the owner|support|you)\b/i.test(question)
    const userMessage = { id: nextId.current++, sender: 'visitor' as const, text: question }
    const assistantMessage = {
      id: nextId.current++,
      sender: 'assistant' as const,
      text: answer ?? 'I don’t have an answer for that yet. If you’d like, you can send a support request to the owner below.',
    }
    setMessages((current) => [
      ...current,
      userMessage,
      assistantMessage,
    ])
    setHandoffPending(asksForPerson)
    setHandoffError('')
    setSignInRequired(false)
    setDraft('')
  }

  function submitMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    sendMessage(draft)
  }

  async function submitHandoff() {
    if (handoffSending) return
    setHandoffSending(true)
    setHandoffError('')
    const message = messages.filter((item) => item.sender === 'visitor').slice(-8).map((item) => item.text).join('\n').slice(0, 2000)
    try {
      const response = await fetch('/api/support/requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ consent: true, message }),
      })
      let payload: unknown
      try {
        payload = await response.json()
      } catch (error) {
        if (error instanceof SyntaxError || error instanceof TypeError) {
          setHandoffError('We could not confirm the request status. Please try again.')
          return
        }
        throw error
      }
      if (!response.ok) {
        setSignInRequired(response.status === 401)
        setHandoffError(payload && typeof payload === 'object' && 'error' in payload && typeof payload.error === 'string'
          ? payload.error
          : 'We could not submit your support request. Please try again.')
        return
      }
      if (!payload || typeof payload !== 'object' ||
        !('requestId' in payload) || typeof payload.requestId !== 'string' || !supportRequestIdPattern.test(payload.requestId) ||
        !('notificationState' in payload) ||
        (payload.notificationState !== 'sent' &&
          payload.notificationState !== 'already_sent' &&
          payload.notificationState !== 'already_attempted' &&
          payload.notificationState !== 'not_configured' &&
          payload.notificationState !== 'failed')) {
        setHandoffError('We could not confirm the request status. Please try again.')
        return
      }
      setHandoffPending(false)
      setActiveRequestId(payload.requestId)
      const confirmation = payload.notificationState === 'sent'
        ? `Your request is active and the owner was notified on Telegram. Reference: ${payload.requestId}. I’ll let you know here when a human accepts it.`
        : payload.notificationState === 'already_sent'
          ? `Your request is active in the owner’s queue. No duplicate Telegram alert was sent. Reference: ${payload.requestId}.`
          : payload.notificationState === 'already_attempted'
            ? `Your request is saved in the owner inbox as ${payload.requestId}. A Telegram alert may already have been delivered, so no duplicate will be sent.`
            : `Your request is saved in the owner inbox as ${payload.requestId}, but Telegram could not confirm a notification.`
      const confirmationMessage: Message = {
        id: nextId.current++,
        sender: 'assistant',
        text: confirmation,
      }
      setMessages((current) => [...current, confirmationMessage])
    } catch (error) {
      if (error instanceof TypeError) {
        setHandoffError('We could not reach support. Please check your connection and try again.')
      } else {
        throw error
      }
    } finally {
      setHandoffSending(false)
    }
  }

  return (
    <div className="support-chat">
      {open && <section className="support-chat-panel" id="support-chat-panel" role="dialog" aria-modal="false" aria-labelledby="support-chat-title">
        <header className="support-chat-header">
          <AppLogo className="support-chat-logo" size={34} />
          <div>
            <strong id="support-chat-title">HZ Events support</strong>
            <small>Quick answers about the website</small>
          </div>
          <button type="button" className="support-chat-close" onClick={() => setOpen(false)} aria-label="Close support chat"><X size={18} /></button>
        </header>
        <div className="support-chat-messages" role="log" aria-live="polite" aria-relevant="additions">
          {messages.map((message) => <div key={message.id} className={`support-chat-message support-chat-${message.sender}`}>
            {message.sender === 'assistant' && <AppLogo className="support-chat-avatar" size={24} />}
            <p>{message.text}</p>
          </div>)}
          {messages.length === 1 && <div className="support-chat-suggestions">
            {quickQuestions.map((question) => <button key={question} type="button" onClick={() => sendMessage(question)}>{question}</button>)}
          </div>}
          {handoffPending && <div className="support-chat-handoff">
            <p>Your registered email and recent messages will be saved in the private owner inbox. Telegram receives only a request reference, not your details.</p>
            <div>
              <button type="button" disabled={handoffSending} onClick={() => { setHandoffPending(false); setHandoffError('') }}>Cancel</button>
              <button type="button" disabled={handoffSending} onClick={() => void submitHandoff()}>{handoffSending ? <><LoaderCircle className="auth-spinner" size={14} /> Sending</> : 'Send support request'}</button>
            </div>
            {handoffError && <p className="support-chat-handoff-error" role="alert">{handoffError}{signInRequired && <> <Link href="/login">Sign in</Link> before retrying.</>}</p>}
          </div>}
          {statusCheckFailed && activeRequestId && <p className="support-chat-status-error" role="status">I can’t check the acceptance status right now. I’ll keep trying.</p>}
          <div ref={messagesEndRef} />
        </div>
        <p className="support-chat-note">Quick answers only. Don’t share passwords or private ticket codes here.</p>
        <form className="support-chat-form" onSubmit={submitMessage}>
          <input
            ref={inputRef}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder="Ask a question..."
            aria-label="Ask HZ Events support"
            autoComplete="off"
            maxLength={500}
          />
          <button type="submit" disabled={!draft.trim()} aria-label="Send message"><Send size={17} /></button>
        </form>
      </section>}
      <button
        type="button"
        className={`support-chat-toggle ${open ? 'is-open' : ''}`}
        data-tour="support-chat-toggle"
        aria-label={open ? 'Close support chat' : acceptanceNotice ? 'Open support chat. A human accepted your request.' : 'Open support chat'}
        aria-expanded={open}
        aria-controls="support-chat-panel"
        onClick={() => {
          if (!open) setAcceptanceNotice(false)
          setOpen((current) => !current)
        }}
      >
        {open ? <X size={19} /> : <MessageCircle size={19} />}
        <span>{open ? 'Close chat' : 'Support'}</span>
      </button>
      {acceptanceNotice && !open && <span className="support-chat-accepted-badge" role="status">A human accepted</span>}
    </div>
  )
}
