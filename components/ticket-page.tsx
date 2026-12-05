'use client'

import Link from 'next/link'
import { formatTime } from '@/lib/format'
import { ArrowLeft, CalendarDays, MapPin, Printer, TicketCheck } from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'

type Ticket = { ticket_code: string; guest_name: string; event_title: string; event_date: string; event_time: string; venue: string }

export default function TicketPage({ ticket }: { ticket: Ticket }) {
  const url = ticket.ticket_code
  return <main className="guest-ticket-page"><Link className="ticket-back" href="/"><ArrowLeft size={15} /> Back to HZ Events</Link><article className="guest-ticket"><header className="guest-ticket-header"><span className="invitation-brand">HZ <i>EVENTS</i></span><span>OFFICIAL GUEST PASS</span></header><div className="guest-ticket-main"><span className="invitation-kicker">YOU’RE ON THE LIST</span><h1>{ticket.event_title}</h1><p className="guest-ticket-welcome">We look forward to seeing you, {ticket.guest_name.split(' ')[0]}.</p><div className="guest-ticket-qr"><QRCodeSVG value={url} size={210} level="H" includeMargin /></div><p className="guest-ticket-scan">Present this QR code at the event entrance.</p><div className="guest-ticket-info"><div><CalendarDays size={17} /><span><small>DATE & TIME</small><strong>{formatDate(ticket.event_date)}{ticket.event_time ? ` · ${ticket.event_time}` : ''}</strong></span></div><div><MapPin size={17} /><span><small>VENUE</small><strong>{ticket.venue || 'Venue to be announced'}</strong></span></div><div><TicketCheck size={17} /><span><small>GUEST</small><strong>{ticket.guest_name}</strong></span></div></div><button className="guest-ticket-print" onClick={() => window.print()}><Printer size={16} /> Save or print ticket</button></div><footer className="guest-ticket-footer">Keep your ticket ready for a smooth arrival.</footer></article></main>
}

function formatDate(value: string) { return new Date(`${value}T12:00:00`).toLocaleDateString('en', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }) }
