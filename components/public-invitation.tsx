'use client'

import { useState } from 'react'
import { CalendarDays, Check, Clock3, MapPin, TicketCheck } from 'lucide-react'

export default function PublicInvitation({ slug }: { slug: string }) {
  const [submitted, setSubmitted] = useState(false)
  const [guestName, setGuestName] = useState('')
  const [error, setError] = useState('')
  const corporate = slug.toLowerCase().includes('summit') || slug.toLowerCase().includes('conference')
  const title = corporate ? 'HZ Digital Partner Summit' : 'Sofia’s 18th Birthday'
  const venue = corporate ? 'Grand Hyatt Manila, Bonifacio Global City' : 'The Glass Garden, Pasig City'
  const date = corporate ? 'Saturday, December 12, 2026' : 'Sunday, December 06, 2026'
  const description = corporate
    ? 'A day of fresh ideas, meaningful connections, and a closer look at what’s next for our digital community.'
    : 'A night of golden moments, good music, and the people who make every year unforgettable. We can’t wait to celebrate with you.'
  const addToCalendar = () => {
    const dateTime = corporate ? '20261212T090000' : '20261206T180000'
    const endTime = corporate ? '20261212T170000' : '20261206T230000'
    const calendar = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'BEGIN:VEVENT', `DTSTART;TZID=Asia/Manila:${dateTime}`, `DTEND;TZID=Asia/Manila:${endTime}`, `SUMMARY:${title}`, `LOCATION:${venue}`, `DESCRIPTION:${description}`, 'END:VEVENT', 'END:VCALENDAR'].join('\\r\\n')
    const url = URL.createObjectURL(new Blob([calendar], { type: 'text/calendar;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = 'hz-event.ics'
    link.click()
    URL.revokeObjectURL(url)
  }

  return <main className={`invitation-page ${corporate ? 'invitation-corporate' : 'invitation-personal'}`}>
    <div className="invitation-topbar"><span className="invitation-brand">HZ <i>EVENTS</i></span><span>AN INVITATION FOR YOU</span></div>
    <section className="invitation-hero"><div className="invitation-hero-copy"><span className="invitation-kicker">{corporate ? 'CONNECT · LEARN · GROW' : 'A NIGHT TO REMEMBER'}</span><h1>{title}</h1><div className="ornament"><span />{corporate ? 'YOU’RE INVITED' : '✦'}<span /></div><p className="invitation-intro">{corporate ? 'Join us for a gathering of ideas and the people shaping what comes next.' : 'With love, the Reyes family invites you to celebrate this milestone with us.'}</p></div><div className="invitation-art"><div className="art-frame"><span className="art-initials">{corporate ? 'HZ' : 'S'}</span><span className="art-caption">{corporate ? 'PARTNER SUMMIT' : 'EST. 2008 · CHAPTER 18'}</span></div><span className="art-star star-a">✦</span><span className="art-star star-b">✧</span><span className="art-sun" /></div></section>
    <section className="invitation-details"><div><CalendarDays size={17} /><span><small>THE DATE</small><strong>{date}</strong></span></div><div><Clock3 size={17} /><span><small>THE TIME</small><strong>{corporate ? '9:00 AM – 5:00 PM' : '6:00 PM until late'}</strong></span></div><div><MapPin size={17} /><span><small>THE PLACE</small><strong>{venue}</strong></span></div></section><div className="invitation-calendar"><button onClick={addToCalendar}><CalendarDays size={15} /> Add to calendar</button></div>
    <div className="invitation-body"><article className="invitation-story"><span className="invitation-kicker">A LITTLE ABOUT THE DAY</span><h2>{corporate ? 'The future is better together.' : 'Eighteen looks good on her.'}</h2><p>{description}</p><div className="invitation-divider"><span /> HZ <span /></div><p className="dress-note"><strong>{corporate ? 'Attire' : 'Dress code'}</strong><br />{corporate ? 'Business casual' : 'Formal · A touch of gold would be lovely'}</p></article><aside className="rsvp-card">{submitted ? <div className="rsvp-confirmation"><span className="confirm-mark"><Check size={22} /></span><span className="invitation-kicker">YOU’RE ON THE LIST</span><h2>We’ll see you there, {guestName.split(' ')[0]}.</h2><p>Your RSVP is confirmed. Keep this ticket handy when you arrive.</p><div className="ticket-card"><div className="qr-art" aria-label="Decorative QR ticket code">{Array.from({ length: 100 }, (_, index) => <i key={index} className={(index * 7 + index * index) % 5 < 2 || [0,1,2,3,4,5,6,10,16,20,21,22,23,24,30,36,40,41,42,43,44,50,56,60,61,62,63,64,70,76,80,81,82,83,84,90,96].includes(index) ? 'dark' : ''} />)}</div><div><span>ADMIT ONE</span><strong>{guestName}</strong><small>{date} · {corporate ? '9:00 AM' : '6:00 PM'}</small></div><TicketCheck size={21} /></div><button className="invitation-action secondary-action" onClick={() => window.print()}>Save ticket</button></div> : <><span className="invitation-kicker">KINDLY RESPOND</span><h2>Will you be joining us?</h2><p>Let us know by {corporate ? 'December 5, 2026' : 'November 29, 2026'}.</p><form className="rsvp-form" onSubmit={(event) => { event.preventDefault(); const form = new FormData(event.currentTarget); const name = String(form.get('name') || '').trim(); const email = String(form.get('email') || '').trim(); if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { setError('Please enter your name and a valid email address.'); return } setGuestName(name); setError(''); setSubmitted(true) }}><label>Your name<input name="name" value={guestName} onChange={(event) => setGuestName(event.target.value)} placeholder="Full name" required /></label><label>Email address<input type="email" name="email" placeholder="you@example.com" required /></label><label>Will you attend?<select name="rsvp" defaultValue="yes"><option value="yes">Joyfully accepts</option><option value="no">Regretfully declines</option></select></label>{error && <span className="invitation-error">{error}</span>}<button type="submit" className="invitation-action">{corporate ? 'Register for the summit' : 'Send my RSVP'} <span>→</span></button><small className="form-privacy">Your details are only shared with the event host.</small></form></>}</aside></div>
    <footer className="invitation-footer"><span>MADE WITH CARE BY <strong>HZ DIGITAL INVITATION</strong></span><span>CREATE · INVITE · CELEBRATE</span></footer>
  </main>
}
