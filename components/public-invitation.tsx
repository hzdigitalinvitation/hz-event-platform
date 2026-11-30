'use client'

import { useRef, useState, type FormEvent } from 'react'
import { CalendarDays, Check, ChevronDown, Clock3, MapPin, TicketCheck } from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'
import { createClient } from '@/lib/supabase/client'

type PublicEvent = { id: string; title: string; slug: string; description: string; event_type: string; event_date: string; event_time: string; venue: string; capacity: number; registered_count: number }
type Ticket = { ticket_code: string; guest_name: string; event_title: string; event_date: string; event_time: string; venue: string }

type IconDisplay = 'celebrant' | 'event' | 'initials'

export default function PublicInvitation({ event, celebrantName, iconDisplay }: { event: PublicEvent; celebrantName?: string | null; iconDisplay?: string | null }) {
  const [ticket, setTicket] = useState<Ticket | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [remaining, setRemaining] = useState(Math.max(0, event.capacity - Number(event.registered_count)))
  const corporate = /corporate|seminar|conference|summit/i.test(event.event_type)
  const supabase = createClient()
  const date = formatDate(event.event_date)
  const startTime = event.event_time || 'Time to be announced'

  function addToCalendar() {
    const startDate = event.event_date.replaceAll('-', '')
    const startTimeValue = event.event_time.match(/(\d{1,2}):(\d{2})\s*(AM|PM)/i)
    let calendarDate = `${startDate}T090000`
    if (startTimeValue) {
      let hour = Number(startTimeValue[1]) % 12
      if (startTimeValue[3].toUpperCase() === 'PM') hour += 12
      calendarDate = `${startDate}T${String(hour).padStart(2, '0')}${startTimeValue[2]}00`
    }
    const dateEnd = new Date(`${event.event_date}T09:00:00`)
    dateEnd.setHours(dateEnd.getHours() + 2)
    const endValue = `${event.event_date.replaceAll('-', '')}T${String(dateEnd.getHours()).padStart(2, '0')}${String(dateEnd.getMinutes()).padStart(2, '0')}00`
    const content = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'BEGIN:VEVENT', `DTSTART;TZID=Asia/Manila:${calendarDate}`, `DTEND;TZID=Asia/Manila:${endValue}`, `SUMMARY:${event.title}`, `LOCATION:${event.venue}`, `DESCRIPTION:${event.description}`, 'END:VEVENT', 'END:VCALENDAR'].join('\r\n')
    const url = URL.createObjectURL(new Blob([content], { type: 'text/calendar;charset=utf-8' }))
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = `${event.slug}.ics`
    anchor.click()
    URL.revokeObjectURL(url)
  }

  async function submitRsvp(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError('')
    setBusy(true)
    const form = new FormData(e.currentTarget)
    const { data, error: requestError } = await supabase.rpc('register_event_guest', {
      p_slug: event.slug,
      p_guest_name: String(form.get('name') ?? '').trim(),
      p_guest_email: String(form.get('email') ?? '').trim().toLowerCase(),
      p_guest_phone: String(form.get('phone') ?? '').trim(),
    })
    setBusy(false)
    if (requestError) {
      const detail = requestError.message.toLowerCase()
      setError(detail.includes('already_registered') || detail.includes('duplicate key') ? 'This email already has an RSVP for this event.' : detail.includes('event_full') ? 'This event has reached capacity.' : 'We could not save your RSVP. Check your details and try again.')
      return
    }
    const result = Array.isArray(data) ? data[0] : data
    if (!result?.ticket_code) { setError('The RSVP did not return a ticket. Please try again.'); return }
    setTicket(result as Ticket)
    setRemaining((current) => Math.max(0, current - 1))
  }

  return <main className={`invitation-page ${corporate ? 'invitation-corporate' : 'invitation-personal'}`}>
    <header className="invitation-topbar"><span className="invitation-brand">HZ <i>EVENTS</i></span><span>AN INVITATION FOR YOU</span></header>
    <section className="invitation-hero"><div className="invitation-hero-copy"><span className="invitation-kicker">{corporate ? 'CONNECT · LEARN · GROW' : 'A NIGHT TO REMEMBER'}</span><h1>{event.title}</h1><div className="ornament"><span />YOU’RE INVITED<span /></div><p className="invitation-intro">{event.description || 'We would love to have you join us for this special occasion.'}</p></div><div className="invitation-art"><div className="art-frame"><span className="art-initials">{corporate ? 'HZ' : initials(event.title)}</span><span className="art-caption">{event.event_type.toUpperCase()}</span></div><span className="art-star star-a" aria-hidden="true">✦</span><span className="art-star star-b" aria-hidden="true">✧</span><span className="art-sun" aria-hidden="true" /></div></section>
    <section className="invitation-details"><div><CalendarDays size={17} /><span><small>THE DATE</small><strong>{date}</strong></span></div><div><Clock3 size={17} /><span><small>THE TIME</small><strong>{startTime}</strong></span></div><div><MapPin size={17} /><span><small>THE PLACE</small><strong>{event.venue || 'Venue to be announced'}</strong></span></div></section>
    <div className="invitation-calendar"><button onClick={addToCalendar}><CalendarDays size={15} /> Add to calendar</button></div>
    <div className="invitation-body"><article className="invitation-story"><span className="invitation-kicker">A LITTLE ABOUT THE DAY</span><h2>{corporate ? 'The future is better together.' : 'A moment worth celebrating.'}</h2><p>{event.description || 'Join us for a memorable gathering with friends, family, and community.'}</p><div className="invitation-divider"><span /> HZ <span /></div><p className="dress-note"><strong>Event type</strong><br />{event.event_type}</p></article>
      <aside className="rsvp-card">{ticket ? <div className="rsvp-confirmation"><span className="confirm-mark"><Check size={22} /></span><span className="invitation-kicker">YOU’RE ON THE LIST</span><h2>We’ll see you there, {ticket.guest_name.split(' ')[0]}.</h2><p>Your RSVP is confirmed. Save this ticket and have the QR code ready at the door.</p><div className="ticket-card"><div className="ticket-qr"><QRCodeSVG value={`${window.location.origin}/ticket/${ticket.ticket_code}`} size={94} level="H" includeMargin /></div><div className="ticket-details"><span>ADMIT ONE</span><strong>{ticket.guest_name}</strong><small>{date} · {startTime}</small><small className="ticket-venue">{event.venue}</small></div><TicketCheck size={21} /></div><a className="invitation-action secondary-action ticket-link" href={`/ticket/${ticket.ticket_code}`} target="_blank" rel="noreferrer">Open ticket</a></div> : <><span className="invitation-kicker">KINDLY RESPOND</span><h2>Will you be joining us?</h2><p>Reserve your place with a quick RSVP.</p>{remaining > 0 ? <form className="rsvp-form" onSubmit={submitRsvp}><label>Full name<input name="name" autoComplete="name" required minLength={1} maxLength={120} placeholder="Your full name" /></label><label>Email address<input name="email" type="email" autoComplete="email" required maxLength={320} placeholder="you@email.com" /></label><label>Phone number <span>(optional)</span><input name="phone" type="tel" autoComplete="tel" maxLength={40} placeholder="+63 917 000 0000" /></label>{error && <p className="form-error" role="alert">{error}</p>}<button className="invitation-action" type="submit" disabled={busy}>{busy ? 'Confirming RSVP…' : 'Confirm my RSVP'}</button><small className="rsvp-privacy">Your details are shared only with the event organizer.</small></form> : <p className="rsvp-full">RSVPs are now closed because this event has reached capacity.</p>}</>}</aside>
    </div><footer className="invitation-footer"><span>EVENT INVITATION BY <strong>HZ EVENTS</strong></span><span>CREATE · INVITE · CELEBRATE</span></footer>
  </main>
}

function initials(value: string) { return value.split(/\s+/).map((part) => part[0]).filter(Boolean).slice(0, 2).join('').toUpperCase() || 'HZ' }
function formatDate(value: string) { return new Date(`${value}T12:00:00`).toLocaleDateString('en', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }) }
