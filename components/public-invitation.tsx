'use client'

import { useRef, useState, type CSSProperties, type FormEvent } from 'react'
import { CalendarDays, Check, ChevronDown, Clock3, MapPin, Navigation, TicketCheck } from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'
import { createClient } from '@/lib/supabase/client'
import { ensureAccessible, themeForType } from '@/lib/themes'
import { formatTime, parseTime } from '@/lib/format'

type PublicEvent = { id: string; title: string; slug: string; description: string; event_type: string; event_date: string; event_time: string; venue: string; capacity: number; registered_count: number }
type Ticket = { ticket_code: string; guest_name: string; event_title: string; event_date: string; event_time: string; venue: string }
type IconDisplay = 'celebrant' | 'event' | 'initials'
type Props = {
  event: PublicEvent
  celebrantName?: string | null
  iconDisplay?: string | null
  accentColor?: string | null
  venueAddress?: string | null
  occasionLabel?: string | null
  themeStyle?: string | null
}

export default function PublicInvitation({ event, celebrantName, iconDisplay, accentColor, venueAddress, occasionLabel, themeStyle }: Props) {
  const [ticket, setTicket] = useState<Ticket | null>(null)
  const [declined, setDeclined] = useState(false)
  const [attending, setAttending] = useState<'yes' | 'no'>('yes')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [active, setActive] = useState(0)
  const scroller = useRef<HTMLDivElement>(null)
  const [remaining, setRemaining] = useState(Math.max(0, event.capacity - Number(event.registered_count)))
  const theme = themeForType(event.event_type, themeStyle)
  const professional = theme.key === 'professional'
  const supabase = createClient()
  const date = formatDate(event.event_date)
  const startTime = event.event_time ? formatTime(event.event_time) : 'Time to be announced'
  const address = (venueAddress ?? '').trim()
  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([event.venue, address].filter(Boolean).join(', '))}`

  function addToCalendar() {
    const t = parseTime(event.event_time) ?? { h: 9, m: 0 }
    const pad = (n: number) => String(n).padStart(2, '0')
    const start = `${event.event_date.replaceAll('-', '')}T${pad(t.h)}${pad(t.m)}00`
    const endDate = new Date(`${event.event_date}T${pad(t.h)}:${pad(t.m)}:00`)
    endDate.setHours(endDate.getHours() + 2)
    const end = `${endDate.getFullYear()}${pad(endDate.getMonth() + 1)}${pad(endDate.getDate())}T${pad(endDate.getHours())}${pad(endDate.getMinutes())}00`
    const content = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'BEGIN:VEVENT', `DTSTART;TZID=Asia/Manila:${start}`, `DTEND;TZID=Asia/Manila:${end}`, `SUMMARY:${event.title}`, `LOCATION:${[event.venue, address].filter(Boolean).join(', ')}`, `DESCRIPTION:${event.description}`, 'END:VEVENT', 'END:VCALENDAR'].join('\r\n')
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
    const name = String(form.get('name') ?? '').trim()
    const email = String(form.get('email') ?? '').trim().toLowerCase()
    const phone = String(form.get('phone') ?? '').trim()

    if (attending === 'no') {
      const { error: declineError } = await supabase.rpc('decline_event_rsvp', { p_slug: event.slug, p_guest_name: name, p_guest_email: email, p_note: null })
      setBusy(false)
      if (declineError) { setError('We could not save your reply. Please try again.'); return }
      setDeclined(true)
      return
    }

    const { data, error: requestError } = await supabase.rpc('register_event_guest', { p_slug: event.slug, p_guest_name: name, p_guest_email: email, p_guest_phone: phone })
    if (requestError) {
      setBusy(false)
      const detail = requestError.message.toLowerCase()
      setError(detail.includes('already_registered') || detail.includes('duplicate key') ? 'This email already has an RSVP for this event.' : detail.includes('event_full') ? 'This event has reached capacity.' : 'We could not save your RSVP. Check your details and try again.')
      return
    }
    const result = Array.isArray(data) ? data[0] : data
    if (!result?.ticket_code) { setBusy(false); setError('The RSVP did not return a ticket. Please try again.'); return }
    await supabase.rpc('set_rsvp_party_size', { p_ticket_code: result.ticket_code, p_party_size: Number(form.get('party') ?? 1), p_note: null })
    setBusy(false)
    setTicket(result as Ticket)
    setRemaining((current) => Math.max(0, current - 1))
  }

  const celebrant = (celebrantName ?? '').trim()
  const mode: IconDisplay = iconDisplay === 'event' || iconDisplay === 'initials' || iconDisplay === 'celebrant' ? iconDisplay : 'celebrant'
  const headline = celebrant || event.title
  const iconText = professional ? 'HZ' : mode === 'event' ? event.title : mode === 'initials' ? initials(celebrant || event.title) : (celebrant || initials(event.title))
  const iconSize = iconText.length <= 3 ? 'xl' : iconText.length <= 10 ? 'lg' : iconText.length <= 20 ? 'md' : 'sm'
  const sealLabel = (occasionLabel ?? '').trim() || event.event_type
  const accent = ensureAccessible(accentColor || theme.defaultAccent, [theme.bg]).hex
  const eyebrow = theme.eyebrow ?? event.event_type
  const inviteLine = (celebrant ? theme.inviteLine : theme.inviteLineNoName ?? theme.inviteLine).replace('{celebrant}', celebrant)
  const artStyle: CSSProperties = { WebkitMaskImage: `url(${theme.artUrl})`, maskImage: `url(${theme.artUrl})` }
  const vars = { '--accent': accent, '--bg': theme.bg, '--ink': theme.ink, '--muted': theme.muted, '--font-head': theme.fontPair.heading, '--font-body': theme.fontPair.body } as CSSProperties
  const slides = 4

  function onScroll() {
    const el = scroller.current
    if (el) setActive(Math.min(slides - 1, Math.round(el.scrollTop / el.clientHeight)))
  }
  function goTo(index: number) {
    const el = scroller.current
    if (el) el.scrollTo({ top: index * el.clientHeight, behavior: 'smooth' })
  }

  return <main className="story-page" data-theme={theme.key} style={vars}>
    <div className="story-stage">
      <div className="story-progress" aria-hidden="true">{Array.from({ length: slides }, (_, i) => <span key={i} className={i <= active ? 'on' : ''} />)}</div>
      <div className="story-brand">HZ <i>EVENTS</i></div>

      <div className="story-scroll" ref={scroller} onScroll={onScroll}>
        <section className="story-slide story-cover">
          <div className="story-art" style={artStyle} aria-hidden="true" />
          <span className="story-kicker">{eyebrow}</span>
          <div className={`story-medallion size-${iconSize}`}><span className="story-seal-text">{iconText}</span><span className="story-seal-label">{sealLabel}</span></div>
          <h1 className={headline.length > 22 ? 'long' : ''}>{headline}</h1>
          <div className="story-ornament"><span />YOU’RE INVITED<span /></div>
          <p className="story-lead">{inviteLine}</p>
          <button type="button" className="story-next" onClick={() => goTo(1)} aria-label="Next"><span>Swipe up</span><ChevronDown size={18} /></button>
        </section>

        <section className="story-slide">
          <div className="story-art small" style={artStyle} aria-hidden="true" />
          <span className="story-kicker">A LITTLE ABOUT THE DAY</span>
          <h2>{theme.aboutTitle}</h2>
          <div className="story-rule" />
          <p className="story-body">{event.description || theme.aboutBody}</p>
          <p className="story-type"><small>OCCASION</small>{sealLabel}</p>
          <button type="button" className="story-next" onClick={() => goTo(2)} aria-label="Next"><span>The details</span><ChevronDown size={18} /></button>
        </section>

        <section className="story-slide">
          <span className="story-kicker">SAVE THE DATE</span>
          <h2>Mark your calendar.</h2>
          <ul className="story-details">
            <li><CalendarDays size={18} /><span><small>THE DATE</small><strong>{date}</strong></span></li>
            <li><Clock3 size={18} /><span><small>THE TIME</small><strong>{startTime}</strong></span></li>
            <li><MapPin size={18} /><span><small>THE PLACE</small><strong>{event.venue || 'Venue to be announced'}</strong>{address && <em>{address}</em>}</span></li>
          </ul>
          <div className="story-actions">
            <button type="button" className="story-ghost" onClick={addToCalendar}><CalendarDays size={15} /> Add to calendar</button>
            {(event.venue || address) && <a className="story-ghost" href={mapsUrl} target="_blank" rel="noreferrer"><Navigation size={15} /> Open in Maps</a>}
          </div>
          <button type="button" className="story-next" onClick={() => goTo(3)} aria-label="Next"><span>RSVP</span><ChevronDown size={18} /></button>
        </section>

        <section className="story-slide story-rsvp">
          {ticket ? <div className="story-confirm">
            <span className="story-check"><Check size={22} /></span>
            <span className="story-kicker">YOU’RE ON THE LIST</span>
            <h2>We’ll see you there, {ticket.guest_name.split(' ')[0]}.</h2>
            <p className="story-body">Your RSVP is confirmed. Keep this QR code ready at the door.</p>
            <div className="story-ticket"><div className="story-qr"><QRCodeSVG value={`${window.location.origin}/ticket/${ticket.ticket_code}`} size={120} level="H" includeMargin /></div><div><small>ADMIT ONE</small><strong>{ticket.guest_name}</strong><span>{date} · {startTime}</span><span>{event.venue}</span></div><TicketCheck size={20} /></div>
            <a className="story-button" href={`/ticket/${ticket.ticket_code}`} target="_blank" rel="noreferrer">Open my ticket</a>
          </div> : declined ? <div className="story-confirm">
            <span className="story-kicker">THANK YOU FOR LETTING US KNOW</span>
            <h2>We’ll miss you.</h2>
            <p className="story-body">Your reply has been shared with the host. Changed your mind? Reload this page to RSVP again.</p>
          </div> : <>
            <span className="story-kicker">KINDLY RESPOND</span>
            <h2>Will you be joining us?</h2>
            <div className="story-choice" role="group" aria-label="Will you attend?">
              <button type="button" className={attending === 'yes' ? 'on' : ''} aria-pressed={attending === 'yes'} onClick={() => setAttending('yes')}>Yes, I’ll be there</button>
              <button type="button" className={attending === 'no' ? 'on' : ''} aria-pressed={attending === 'no'} onClick={() => setAttending('no')}>Sorry, can’t make it</button>
            </div>
            {attending === 'yes' && remaining <= 0 ? <p className="story-body">RSVPs are closed because this event has reached capacity.</p> : <form className="story-form" onSubmit={submitRsvp}>
              <label>Full name<input name="name" autoComplete="name" required maxLength={120} placeholder="Your full name" /></label>
              <label>Email address{attending === 'no' && <em> (optional)</em>}<input name="email" type="email" autoComplete="email" required={attending === 'yes'} maxLength={320} placeholder="you@email.com" /></label>
              {attending === 'yes' && <>
                <label>Phone number <em>(optional)</em><input name="phone" type="tel" autoComplete="tel" maxLength={40} placeholder="+63 917 000 0000" /></label>
                <label>Number of guests <em>(including you)</em><select name="party" defaultValue="1">{Array.from({ length: 10 }, (_, i) => <option key={i + 1} value={i + 1}>{i + 1}</option>)}</select></label>
              </>}
              {error && <p className="story-error" role="alert">{error}</p>}
              <button className="story-button" type="submit" disabled={busy}>{busy ? 'Sending…' : attending === 'yes' ? 'Confirm my RSVP' : 'Send my reply'}</button>
              <small className="story-privacy">Your details are shared only with the event organizer.</small>
            </form>}
          </>}
          <footer className="story-foot">Invitation by <strong>HZ Events</strong></footer>
        </section>
      </div>

      <nav className="story-dots" aria-label="Invitation sections">{Array.from({ length: slides }, (_, i) => <button key={i} type="button" className={i === active ? 'on' : ''} onClick={() => goTo(i)} aria-label={`Go to section ${i + 1}`}><i /></button>)}</nav>
    </div>
  </main>
}

function initials(value: string) { return value.split(/\s+/).map((part) => part[0]).filter(Boolean).slice(0, 2).join('').toUpperCase() || 'HZ' }
function formatDate(value: string) { return new Date(`${value}T12:00:00`).toLocaleDateString('en', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }) }
