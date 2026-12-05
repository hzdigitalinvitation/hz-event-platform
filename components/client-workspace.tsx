'use client'

import { Fragment, useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  ArrowDownToLine, ArrowLeft, ArrowRight, CalendarDays, Check, CheckCircle2, ChevronDown, CircleHelp,
  ClipboardList, ExternalLink, LayoutDashboard, LoaderCircle, LogOut, Menu, Plus, QrCode,
  Search, ShieldCheck, TicketCheck, UserRound, Users, X, ArrowUp, ArrowDown, ArrowUpDown,
} from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import AccentPicker from '@/components/accent-picker'
import AppLogo from '@/components/app-logo'
import WelcomeTour, { type WelcomeTourStep } from '@/components/welcome-tour'
import { formatTime } from '@/lib/format'
import { STYLE_OPTIONS, ensureAccessible, normalizeHex, themeForType } from '@/lib/themes'


type Role = 'owner' | 'client'
type Profile = { id: string; display_name: string; email: string; role: Role; client_id: string | null }
type Client = { id: string; name: string; email: string; phone: string | null; status: string; linked_user_id: string | null; created_by: string; created_at: string }
type Event = { id: string; client_id: string; created_by: string; title: string; slug: string; description: string; event_type: string; event_date: string; event_time: string; venue: string; capacity: number; status: string; created_at: string; accent_color: string | null; celebrant_name: string | null }
type Guest = { id: string; event_id: string; guest_name: string; guest_email: string; guest_phone: string; ticket_code: string; registered_at: string; checked_in_at: string | null; party_size?: number | null }
type Decline = { id: string; event_id: string; guest_name: string; guest_email: string | null; created_at: string }
type Tab= 'Overview' | 'Events' | 'Clients' | 'Guests' | 'Check-in'
type Props = { userId: string; profile: Profile; clients: Client[]; events: Event[]; guests: Guest[]; declines?: Decline[]; creators: Pick<Profile, 'id' | 'display_name' | 'email'>[]; checkInOnly?: boolean; checkInEventId?: string; checkInBackHref?: string; initialTab?: Tab; showWelcomeTour?: boolean }

const nav: { label: Tab; icon: typeof LayoutDashboard }[] = [
  { label: 'Overview',  icon: LayoutDashboard },
  { label: 'Events', icon: CalendarDays },
  { label: 'Clients', icon: Users },
  { label: 'Guests', icon: ClipboardList },
  { label: 'Check-in', icon: QrCode },
]

type EventTab = 'active' | 'completed' | 'archived'
type SortKey = 'event' | 'date' | 'guests'
const EVENT_TABS: { key: EventTab; label: string; statuses: string[] }[] = [
  { key: 'active',    label: 'Active',    statuses: ['draft', 'published'] },
  { key: 'completed', label: 'Completed', statuses: ['completed'] },
  { key: 'archived',  label: 'Archived',  statuses: ['archived'] },
]

const clientTourSteps: WelcomeTourStep[] = [
  { title: 'Workspace navigation', description: 'Use the sidebar to move between Overview, Events, Guests, and Check-in. Your overview brings event and attendance totals together.', targets: ['[data-tour="workspace-navigation"]'] },
  { title: 'Create an event', description: 'Start here to add the event name, date, venue, capacity, and invitation style. You can save a draft and publish it when it is ready.', targets: ['[data-tour="create-event"]'] },
  { title: 'Manage your events', description: 'Review event status, sort or search the list, and publish, complete, restore, or archive an event from its row.', targets: ['[data-tour="event-status-tabs"]', '[data-tour="event-management"]'] },
  { title: 'Share the invitation', description: 'Once an event is published, use its Invite link to share the RSVP page. Guests who register receive a ticket for that event.', targets: ['[data-tour="event-invite-action"]', '[data-tour="event-status-tabs"]'] },
  { title: 'Manage your guest list', description: 'Guest RSVPs appear grouped by event. Search guests, check party size and ticket status, and export the list to CSV.', targets: ['[data-tour="guest-search"]', '[data-tour="guest-list"]'] },
  { title: 'Choose an event for check-in', description: 'Check-in is event-specific. Choose the event you are hosting to open its scanner and arrival list.', targets: ['[data-tour="checkin-open-first"]', '[data-tour="checkin-picker"]'] },
  { title: 'Scan tickets at the door', description: 'The scanner verifies QR tickets against the selected event. Your event’s registered, checked-in, and remaining guest totals stay visible here.', targets: ['[data-tour="checkin-scanner"]', '[data-tour="checkin-picker"]'] },
  { title: 'Verify a ticket manually', description: 'If scanning is unavailable, paste a ticket code or ticket link here. Tickets for another event are rejected.', targets: ['[data-tour="checkin-manual"]', '[data-tour="checkin-picker"]'] },
  { title: 'Get help when you need it', description: 'Open Support for quick answers. If the assistant cannot help or you need the owner, you can confirm a private support request.', targets: ['[data-tour="support-chat-toggle"]'] },
]
const clientTourTabs: Tab[] = ['Overview', 'Events', 'Events', 'Events', 'Guests', 'Check-in', 'Check-in', 'Check-in', 'Overview']


export default function ClientWorkspace({ userId, profile, clients: initialClients, events: initialEvents, guests: initialGuests, declines = [], creators, checkInOnly = false, checkInEventId, checkInBackHref = '/', initialTab, showWelcomeTour = true }: Props) {
  const router = useRouter()
  const supabase = createClient()
  const [tab, setTab] = useState<Tab>(checkInOnly ? 'Check-in' : initialTab ?? 'Overview')
  const tourReturnTab = useRef(tab)
  const [eventTab, setEventTab] = useState<EventTab>('active')
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set())
  const [pageSize, setPageSize] = useState(5)
  const [nameQuery, setNameQuery] = useState('')
const [searchOpen, setSearchOpen] = useState(false)
const [sort, setSort] = useState<{ key: SortKey; dir: 'asc' | 'desc' }>({ key: 'date', dir: 'asc' })
const [page, setPage] = useState(1)
  const [clients, setClients] = useState(initialClients)
  const [events, setEvents] = useState(initialEvents)
  const [guests, setGuests] = useState(initialGuests)
    const [dialog, setDialog] = useState<'client' | 'event' | null>(null)
  const [newEventType, setNewEventType] = useState('Other')
  const [accent, setAccent] = useState('')
  const [newStyle, setNewStyle] = useState('auto')
  const [notice, setNotice] = useState('')
  const [noticeTone, setNoticeTone] = useState<'error' | 'success'>('error')
  const [saving, setSaving] = useState(false)
  const [query, setQuery] = useState('')
  const [mobileNav, setMobileNav] = useState(false)
  const [scannerEnabled, setScannerEnabled] = useState(false)
  const [checkResult, setCheckResult] = useState<{ state: string; guest?: string; event?: string } | null>(null)
  const notify = useCallback((message: string, tone: 'error' | 'success' = 'error') => {
    setNoticeTone(tone)
    setNotice(message)
  }, [])
  const owner = profile.role === 'owner'
  const locked = !owner && !profile.client_id // signed up, but HZ Digital has not activated the account yet
  const changeTourStep = useCallback((step: number | null) => {
    if (step === null) {
      if (checkInOnly) {
        router.push(checkInBackHref)
        return
      }
      setTab(tourReturnTab.current)
      setMobileNav(false)
      return
    }
    if (checkInOnly) {
      if (step < 6) {
        router.push(checkInBackHref)
        return
      }
      setTab('Check-in')
      setMobileNav(false)
      return
    }
    if (step === 6) {
      const event = events.find((item) => item.status === 'published') ?? events[0]
      if (event) {
        router.push(`/events/${encodeURIComponent(event.id)}/check-in?returnTo=Check-in`)
        return
      }
    }
    const nextTab = clientTourTabs[step]
    if (!nextTab) return
    setTab(nextTab)
    setQuery('')
    setMobileNav(step === 0)
  }, [checkInBackHref, checkInOnly, events, router])
  const client = clients.find((item) => item.id === profile.client_id)
  const creatorNames = useMemo(() => new Map(creators.map((item) => [item.id, item.display_name || item.email])), [creators])
  const eventNames = useMemo(() => new Map(events.map((item) => [item.id, item.title])), [events])
  const eventCounts = useMemo(() => Object.fromEntries(
  EVENT_TABS.map((t) => [t.key, events.filter((e) => t.statuses.includes(e.status)).length])
) as Record<EventTab, number>, [events])
const guestCounts = useMemo(() => {
  const map = new Map<string, number>()
  guests.forEach((g) => map.set(g.event_id, (map.get(g.event_id) ?? 0) + 1))
  return map
}, [guests])
const dir = sort.dir === 'asc' ? 1 : -1
const visibleEvents = events
  .filter((event) => EVENT_TABS.find((t) => t.key === eventTab)!.statuses.includes(event.status))
  .filter((event) => `${event.title} ${event.venue} ${clientName(event.client_id, clients)}`.toLowerCase().includes(query.toLowerCase()))
  .filter((event) => event.title.toLowerCase().includes(nameQuery.trim().toLowerCase()))
  .sort((a, b) => {
    if (sort.key === 'event') return a.title.localeCompare(b.title) * dir
    if (sort.key === 'guests') return ((guestCounts.get(a.id) ?? 0) - (guestCounts.get(b.id) ?? 0)) * dir
    return `${a.event_date} ${a.event_time ?? ''}`.localeCompare(`${b.event_date} ${b.event_time ?? ''}`) * dir
  })
const totalPages = Math.max(1, Math.ceil(visibleEvents.length / pageSize))
const currentPage = Math.min(page, totalPages)
const pagedEvents = visibleEvents.slice((currentPage - 1) * pageSize, currentPage * pageSize)
const pageStart = visibleEvents.length ? (currentPage - 1) * pageSize + 1 : 0
const pageEnd = Math.min(currentPage * pageSize, visibleEvents.length)
const showPagination = visibleEvents.length > pageSize
const visibleClients = clients.filter((item) => `${item.name} ${item.email}`.toLowerCase().includes(query.toLowerCase()))
  const visibleGuests = guests.filter((item) => `${item.guest_name} ${item.guest_email} ${eventNames.get(item.event_id) ?? ''}`.toLowerCase().includes(query.toLowerCase()))
const guestGroups = (() => {
  const map = new Map<string, Guest[]>()
  visibleGuests.forEach((g) => map.set(g.event_id, [...(map.get(g.event_id) ?? []), g]))
  return Array.from(map, ([eventId, list]) => ({
    eventId,
    event: events.find((e) => e.id === eventId),
    list: [...list].sort((a, b) => b.registered_at.localeCompare(a.registered_at)),
  })).sort((a, b) => (a.event?.event_date ?? '').localeCompare(b.event?.event_date ?? ''))
})()
  const visibleCheckedIn = visibleGuests.filter((guest) => guest.checked_in_at).length
  const published = events.filter((event) => event.status === 'published').length

  useEffect(() => { setEvents(initialEvents); setClients(initialClients); setGuests(initialGuests) }, [initialClients, initialEvents, initialGuests])
  useEffect(() => {
    setScannerEnabled(false)
    setCheckResult(null)
    setNotice('')
  }, [checkInOnly, checkInEventId])
  useEffect(() => { setPage(1) }, [eventTab, query, pageSize, nameQuery, sort])
  async function createClientRecord(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true)
    setNotice('')
    const form = new FormData(event.currentTarget)
    const { error } = await supabase.from('clients').insert({
      name: String(form.get('name')).trim(), email: String(form.get('email')).trim().toLowerCase(),
      phone: String(form.get('phone') ?? '').trim() || null, status: 'invited', created_by: userId,
    })
    setSaving(false)
    if (error) { notify(error.code === '23505' ? 'A client with that email already exists.' : 'We could not save this client. Check the details and try again.'); return }
    setDialog(null)
    router.refresh()
  }

  async function createEventRecord(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (locked) { notify('Your account has not been activated yet.'); return }
    setSaving(true)
    setNotice('')
    const form = new FormData(event.currentTarget)
    const title = String(form.get('title') ?? '').trim()
    const clientId = owner ? String(form.get('client_id') ?? '') : profile.client_id ?? ''
    const slugBase = title.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 56) || 'event'
    const payload = {
      title, client_id: clientId, created_by: userId, slug: `${slugBase}-${crypto.randomUUID().slice(0, 6)}`,
      event_type: String(form.get('event_type') ?? 'Other'), event_date: String(form.get('event_date') ?? ''),
      event_time: String(form.get('event_time') ?? '').trim(), venue: String(form.get('venue') ?? '').trim(),
      description: String(form.get('description') ?? '').trim(), capacity: Number(form.get('capacity') ?? 150),
      status: form.get('status') === 'published' ? 'published' : 'draft',
      celebrant_name: String(form.get('celebrant_name') ?? '').trim() || null,
      icon_display: ['celebrant', 'event', 'initials'].includes(String(form.get('icon_display'))) ? String(form.get('icon_display')) : 'celebrant',
      accent_color: (() => { const hex = normalizeHex(String(form.get('accent_color') ?? '')); return hex ? ensureAccessible(hex, [themeForType(String(form.get('event_type') ?? 'Other'), String(form.get('theme_style') ?? 'auto')).bg]).hex : null })(),
      venue_address: String(form.get('venue_address') ?? '').trim() || null,
      occasion_label: String(form.get('occasion_label') ?? '').trim() || null,
      theme_style: ['kiddie', 'boho', 'cartoon'].includes(String(form.get('theme_style'))) ? String(form.get('theme_style')) : null,
    }
    const { error } = await supabase.from('events').insert(payload)
    setSaving(false)
    if (error) { notify(error.code === '23503' ? 'Select an active client before saving this event.' : 'We could not save this event. Review the required fields and try again.'); return }
    setDialog(null)
    setAccent('')
    setNewStyle('auto')
    setNewEventType('Other')
    setTab('Events')
    setEventTab('active')
    router.refresh()
  }


  function toggleSort(key: SortKey) {
  setSort((current) => current.key === key
    ? { key, dir: current.dir === 'asc' ? 'desc' : 'asc' }
    : { key, dir: 'asc' })
}
function sortIcon(key: SortKey) {
  if (sort.key !== key) return <ArrowUpDown size={13} />
  return sort.dir === 'asc' ? <ArrowUp size={13} /> : <ArrowDown size={13} />
}


  function toggleGroup(eventId: string) {
    setCollapsed((current) => {
      const next = new Set(current)
      if (next.has(eventId)) next.delete(eventId)
      else next.add(eventId)
      return next
    })
  }


  async function updateEvent(eventId: string, status: string) {
    const { error } = await supabase.from('events').update({ status }).eq('id', eventId)
    if (error) { notify('We could not update that event.'); return }
    setEvents((current) => current.map((event) => event.id === eventId ? { ...event, status } : event))
    router.refresh()
  }

  async function archiveClient(item: Client) {
    const { error } = await supabase.from('clients').update({ status: 'archived' }).eq('id', item.id)
    if (error) { notify('We could not archive this client.'); return }
    setClients((current) => current.map((clientItem) => clientItem.id === item.id ? { ...clientItem, status: 'archived' } : clientItem))
    router.refresh()
  }

  const checkIn = useCallback(async (rawCode: string, currentEventId: string) => {
    if (!currentEventId) { notify('Select an event before checking in a guest.'); return }
    const code = rawCode.match(/[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}/i)?.[0]
    if (!code) { setCheckResult({ state: 'invalid' }); setNotice(''); return }
    setCheckResult(null)
    setNotice('')
    let response: Response
    try {
      response = await fetch(`/api/events/${encodeURIComponent(currentEventId)}/check-in`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ticketCode: code }),
      })
    } catch (error) {
      if (error instanceof TypeError) { notify('We could not reach check-in. Please try again.'); return }
      throw error
    }
    let payload: unknown
    try {
      payload = await response.json()
    } catch (error) {
      if (error instanceof SyntaxError || error instanceof TypeError) { notify('We could not verify this ticket. Please try again.'); return }
      throw error
    }
    if (!payload || typeof payload !== 'object') { notify('We could not verify this ticket. Please try again.'); return }
    if (!response.ok) {
      notify('error' in payload && typeof payload.error === 'string' ? payload.error : 'Check-in is unavailable. Please try again.')
      return
    }
    const state = 'state' in payload && typeof payload.state === 'string' ? payload.state : 'invalid'
    const guest = 'guest_name' in payload && typeof payload.guest_name === 'string' ? payload.guest_name : undefined
    const event = 'event_title' in payload && typeof payload.event_title === 'string' ? payload.event_title : undefined
    setCheckResult({ state, guest, event })
    if (state === 'checked_in') {
      setGuests((current) => current.map((guest) => guest.ticket_code === code ? { ...guest, checked_in_at: new Date().toISOString() } : guest))
    }
    if (tab !== 'Check-in') {
      if (state === 'checked_in') notify(`${guest ?? 'Guest'} checked in successfully.`, 'success')
      else if (state === 'already_checked_in') notify(`${guest ?? 'This guest'} is already checked in.`)
      else if (state === 'wrong_event') notify('This ticket is for a different event.')
      else notify('This ticket could not be verified.')
    } else {
      setNotice('')
    }
  }, [notify, tab])

  async function exportGuests() {
    const rows = [['Guest', 'Email', 'Phone', 'Event', 'Registered', 'Check-in'], ...visibleGuests.map((guest) => [guest.guest_name, guest.guest_email, guest.guest_phone, eventNames.get(guest.event_id) ?? '', guest.registered_at, guest.checked_in_at ? 'Checked in' : 'Not yet'])]
    const csv = rows.map((row) => row.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(',')).join('\r\n')
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = 'hz-event-guests.csv'
    link.click()
    URL.revokeObjectURL(url)
  }

  return <div className="workspace-shell">
    {mobileNav && <button className="workspace-scrim" aria-label="Close navigation" onClick={() => setMobileNav(false)} />}
    <aside className={`workspace-sidebar ${mobileNav ? 'is-open' : ''}`}>
      <div className="workspace-brand"><AppLogo className="workspace-brand-mark" size={38} /><span><strong>HZ DIGITAL</strong><small>EVENT MANAGEMENT</small></span><button className="workspace-mobile-close" onClick={() => setMobileNav(false)} aria-label="Close navigation"><X size={18} /></button></div>
      <div className="workspace-switcher"><span className="workspace-switch-mark">{owner ? 'H' : (client?.name ?? profile.display_name ?? 'C').slice(0, 1).toUpperCase()}</span><span><strong>{owner ? 'HZ Digital Inc.' : client?.name ?? 'Client workspace'}</strong><small>{owner ? 'Workspace owner' : 'Client portal'}</small></span></div>
      <div className="workspace-nav-label">WORKSPACE</div>
      <nav className="workspace-nav" aria-label="Workspace navigation" data-tour="workspace-navigation">      {nav.filter((item) => (item.label !== 'Clients' || owner) && (!checkInOnly || item.label === 'Check-in')).map(({ label, icon: Icon }) => <button key={label} className={`workspace-nav-item ${tab === label ? 'active' : ''}`} onClick={() => { setTab(label); setQuery(''); setMobileNav(false) }}><Icon size={17} /><span>{label}</span>{label === 'Events' && <small>{events.length}</small>}{label === 'Clients' && <small>{clients.length}</small>}</button>)}</nav>
      <div className="workspace-sidebar-bottom"><div className="workspace-help"><CircleHelp size={17} /><strong>Need a hand?</strong><p>Your event workspace keeps planning and check-in in one place.</p></div><form action="/auth/signout" method="post" className="workspace-signout-form"><button className="workspace-account" type="submit" aria-label="Sign out"><span className="workspace-avatar">{initials(profile.display_name || profile.email)}</span><span><strong>{profile.display_name || profile.email.split('@')[0]}</strong><small>{profile.email}</small></span><LogOut size={16} /></button></form></div>
    </aside>
    <main className="workspace-main">
      <header className="workspace-topbar"><div className="workspace-heading"><button className="workspace-menu" aria-label="Open navigation" onClick={() => setMobileNav(true)}><Menu size={20} /></button><div><div className="workspace-eyebrow">{owner ? 'HZ DIGITAL INVITATION' : 'CLIENT PORTAL'}</div><h1>{tab}</h1></div></div><div className="workspace-actions">{checkInOnly && <Link className="workspace-outline workspace-checkin-back" href={checkInBackHref}><ArrowLeft size={15} /> Back</Link>}<span className="workspace-date"><span className="workspace-online-dot" /> {owner ? 'Owner' : 'Client'} · Active</span>{!checkInOnly && <button className="workspace-primary" data-tour="create-event" onClick={() => setDialog('event')} disabled={locked} title={locked ? 'Available after HZ Digital activates your account' : undefined}><Plus size={16} /> New event</button>}<form action="/auth/signout" method="post"><button className="workspace-signout" type="submit" aria-label="Sign out" title="Sign out"><LogOut size={17} /></button></form></div></header>
      <div className="workspace-content">
        {notice && <div className={`workspace-notice workspace-notice-${noticeTone}`} role={noticeTone === 'error' ? 'alert' : 'status'}>{notice}<button aria-label="Dismiss message" onClick={() => setNotice('')}><X size={15} /></button></div>}
        {!owner && !profile.client_id ? <section className="workspace-onboarding"><span className="workspace-onboarding-icon"><Users size={23} /></span><div className="workspace-eyebrow">CLIENT ACCESS</div><h2>Waiting for activation</h2><p>Your sign-up with {profile.email} was received. HZ Digital will activate your client workspace shortly. Reload this page once you’ve been told it’s ready.</p></section> : <>
          {tab === 'Overview' && <Overview owner={owner} profile={profile} clients={clients} events={events} guests={guests} onNewEvent={() => setDialog('event')} onTab={setTab} />}
          {tab === 'Clients' && owner && <section className="workspace-page"><PageHeading eyebrow="CLIENT DIRECTORY" title="Clients" description="Manage client access and see every event attached to their account." action={<button className="workspace-primary" onClick={() => setDialog('client')}><Plus size={16} /> Add client</button>} /><SearchBar value={query} onChange={setQuery} placeholder="Search clients by name or email" /><div className="workspace-card workspace-table-card"><div className="workspace-table-wrap"><table className="workspace-table"><thead><tr><th>CLIENT</th><th>PORTAL ACCESS</th><th>EVENTS</th><th>ADDED BY</th><th>ADDED</th><th /></tr></thead><tbody>{visibleClients.map((item) => <tr key={item.id}><td><div className="workspace-person"><span className="workspace-avatar avatar-blue">{initials(item.name)}</span><span><strong>{item.name}</strong><small>{item.email}{item.phone ? ` · ${item.phone}` : ''}</small></span></div></td><td><span className={`workspace-status ${item.linked_user_id ? 'status-live' : item.status === 'archived' ? 'status-muted' : 'status-pending'}`}><i />{item.status === 'archived' ? 'Archived' : item.linked_user_id ? 'Active' : 'Invitation pending'}</span></td><td>{events.filter((event) => event.client_id === item.id).length}</td><td>{creatorNames.get(item.created_by) ?? 'Workspace owner'}</td><td>{formatDate(item.created_at)}</td><td>{item.status !== 'archived' && <button className="workspace-icon-button" aria-label={`Archive ${item.name}`} onClick={() => void archiveClient(item)}><X size={16} /></button>}</td></tr>)}</tbody></table>{visibleClients.length === 0 && <EmptyState title="No clients yet" text="Add a client to start creating and managing their events." action={<button className="workspace-primary" onClick={() => setDialog('client')}><Plus size={16} /> Add client</button>} />}</div><div className="workspace-table-footer">{visibleClients.length} client{visibleClients.length === 1 ? '' : 's'} · Clients activate portal access by signing up with this email.</div></div></section>}
          {tab === 'Events' && <section className="workspace-page"><PageHeading eyebrow="EVENT MANAGEMENT" title="Events" description={owner ? 'Create and manage events across all client accounts.' : 'Events created for your account, all in one place.'} action={<button className="workspace-primary" onClick={() => setDialog('event')}><Plus size={16} /> Create event</button>} /><SearchBar value={query} onChange={setQuery} placeholder="Search events or venues" />
<div className="workspace-subtabs" role="tablist" aria-label="Event status" data-tour="event-status-tabs">
  {EVENT_TABS.map((t) => (
    <button key={t.key} role="tab" aria-selected={eventTab === t.key}
      className={`workspace-subtab ${eventTab === t.key ? 'active' : ''}`}
      onClick={() => setEventTab(t.key)}>
      {t.label}<small>{eventCounts[t.key]}</small>
    </button>
  ))}
</div>
<div className="workspace-card workspace-table-card"><div className="workspace-table-wrap"><table className="workspace-table"><thead><tr>
  <th aria-sort={sort.key === 'event' ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}>
    <div className="workspace-th-event">
      {searchOpen ? (
        <div className="workspace-th-search">
          <Search size={14} />
          <input
            autoFocus
            value={nameQuery}
            onChange={(e) => setNameQuery(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Escape') { setSearchOpen(false); setNameQuery('') } }}
            placeholder="Search event name"
            aria-label="Search event name"
          />
          <button type="button" aria-label="Close search" onClick={() => { setSearchOpen(false); setNameQuery('') }}><X size={14} /></button>
        </div>
      ) : (
        <>
          <button type="button" className="workspace-sort-button" onClick={() => toggleSort('event')}>EVENT {sortIcon('event')}</button>
          <button type="button" className="workspace-th-icon" aria-label="Search events by name" onClick={() => setSearchOpen(true)}><Search size={14} /></button>
        </>
      )}
    </div>
  </th>
  <th>CLIENT</th>
  <th aria-sort={sort.key === 'date' ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}>
    <button type="button" className="workspace-sort-button" onClick={() => toggleSort('date')}>DATE {sortIcon('date')}</button>
  </th>
  <th aria-sort={sort.key === 'guests' ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}>
    <button type="button" className="workspace-sort-button" onClick={() => toggleSort('guests')}>GUESTS {sortIcon('guests')}</button>
  </th>
  <th>CREATED BY</th><th>STATUS</th><th>ACTIONS</th>
</tr></thead><tbody>{pagedEvents.map((event) => { const eventGuests =  guests.filter((guest) => guest.event_id === event.id); return <tr key={event.id}><td><div className="workspace-event"><span className="workspace-event-icon"><CalendarDays size={18} /></span><span><strong>{event.title}</strong><small>{event.event_type} · {event.venue || 'Venue to be announced'}</small></span></div></td><td>{clientName(event.client_id, clients)}</td><td>{formatDate(event.event_date)}<small className="workspace-cell-sub">{event.event_time ? formatTime(event.event_time) : 'Time not set'}</small></td><td><strong>{eventGuests.length}</strong><span className="workspace-cell-sub"> / {event.capacity}</span></td><td>{creatorNames.get(event.created_by) ?? (event.created_by === userId ? 'You' : 'HZ Digital Inc.')}</td><td><span className={`workspace-status ${event.status === 'published' ? 'status-live' : event.status === 'archived' || event.status === 'completed' ? 'status-muted' : 'status-pending'}`}><i />{event.status}</span></td><td><div className="workspace-row-actions"><Link className="workspace-link-button" href={`/events/${event.id}/check-in?returnTo=Events`}><QrCode size={13} /> Check-in</Link>{event.status === 'draft' && <button className="workspace-link-button" onClick={() => void updateEvent(event.id, 'published')}>Publish</button>}{event.status === 'published' && <><Link className="workspace-link-button" data-tour="event-invite-action" href={`/e/${event.slug}`} target="_blank" rel="noreferrer">Invite <ExternalLink size={12} /></Link><button className="workspace-link-button" onClick={() => void updateEvent(event.id, 'completed')}>Complete</button></>}{(event.status === 'completed' || event.status === 'archived') && <button className="workspace-link-button" onClick={() => void updateEvent(event.id, 'published')}>Restore</button>}{event.status !== 'archived' && <button className="workspace-icon-button" aria-label={`Archive ${event.title}`} onClick={() => void updateEvent(event.id, 'archived')}><X size={15} /></button>}</div></td></tr> })}</tbody></table>{visibleEvents.length === 0 && <EmptyState
  title={eventTab === 'active' ? 'No active events' : eventTab === 'completed' ? 'No completed events' : 'No archived events'}
  text={eventTab === 'active' ? 'Create an event to begin collecting RSVPs.' : `Events you mark as ${eventTab} will appear here.`}
  action={eventTab === 'active' ? <button className="workspace-primary" onClick={() => setDialog('event')}><Plus size={16} /> Create event</button> : undefined}
/>}</div><div className="workspace-table-footer workspace-pager-footer">
  <span>
    {visibleEvents.length === 0 ? '0 events' : `Showing ${pageStart}–${pageEnd} of ${visibleEvents.length} event${visibleEvents.length === 1 ? '' : 's'}`}
    {eventTab === 'active' ? ` · ${published} published` : ''}
  </span>
  {visibleEvents.length > 5 && (
    <label className="workspace-page-size">
      Rows per page
      <select value={pageSize} onChange={(e) => setPageSize(Number(e.target.value))}>
        {[5, 10, 20].map((n) => <option key={n} value={n}>{n}</option>)}
      </select>
    </label>
  )}
  {showPagination && (
    <div className="workspace-pagination" role="navigation" aria-label="Events pagination">
      <button className="workspace-outline" disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)}>Previous</button>
      <span>Page {currentPage} of {totalPages}</span>
      <button className="workspace-outline" disabled={currentPage === totalPages} onClick={() => setPage(currentPage + 1)}>Next</button>
    </div>
  )}
</div></div></section>}
          {tab === 'Guests' && <section className="workspace-page"><PageHeading eyebrow="ATTENDEE LIST" title="Guests" description="Search RSVPs, check ticket status, and export your guest list." action={<button className="workspace-outline" onClick={() => void exportGuests()}><ArrowDownToLine size={16} /> Export CSV</button>} /><SearchBar value={query} onChange={setQuery} placeholder="Search guest name, email, or event" tourTarget="guest-search" /><div className="workspace-card workspace-table-card"><div className="workspace-table-wrap" data-tour="guest-list"><table className="workspace-table">
           <thead><tr><th>GUEST</th><th>PARTY</th><th>REGISTERED</th><th>TICKET</th><th>CHECK-IN</th><th /></tr></thead>
<tbody>
  {guestGroups.map(({ eventId, event, list }) => {
    const isCollapsed = collapsed.has(eventId)
    const arrived = list.filter((g) => g.checked_in_at).length
    const people = list.reduce((sum, g) => sum + (g.party_size ?? 1), 0)
    return (
      <Fragment key={eventId}>
        <tr className="workspace-group-row">
          <td colSpan={6}>
            <button type="button" className="workspace-group-toggle" aria-expanded={!isCollapsed} onClick={() => toggleGroup(eventId)}>
              <ChevronDown size={16} className={isCollapsed ? 'is-collapsed' : ''} />
              <span className="workspace-group-title">{event?.title ?? 'Event'}</span>
              <span className="workspace-group-meta">
                {event ? `${formatDate(event.event_date)} · ` : ''}{list.length.toLocaleString()} RSVP{list.length === 1 ? '' : 's'} · {people.toLocaleString()} {people === 1 ? 'person' : 'people'} · {arrived.toLocaleString()} checked in{event ? ` · capacity ${event.capacity.toLocaleString()}` : ''}
              </span>
            </button>
          </td>
        </tr>
        {!isCollapsed && list.map((guest) => (
          <tr key={guest.id}>
            <td><div className="workspace-person"><span className="workspace-avatar avatar-peach">{initials(guest.guest_name)}</span><span><strong>{guest.guest_name}</strong><small>{guest.guest_email}{guest.guest_phone ? ` · ${guest.guest_phone}` : ''}</small></span></div></td>
            <td>{guest.party_size ?? 1}</td>
            <td>{formatDate(guest.registered_at)}</td>
            <td><Link className="workspace-link-button" href={`/ticket/${guest.ticket_code}`} target="_blank" rel="noreferrer"><TicketCheck size={14} /> View ticket</Link></td>
            <td><span className={`workspace-status ${guest.checked_in_at ? 'status-live' : 'status-muted'}`}><i />{guest.checked_in_at ? 'Checked in' : 'Not yet'}</span></td>
            <td>{!guest.checked_in_at && <button className="workspace-link-button" onClick={() => void checkIn(guest.ticket_code, guest.event_id)}>Check in</button>}</td>
          </tr>
        ))}
      </Fragment>
    )
  })}
</tbody>
</table>
{visibleGuests.length === 0 && <EmptyState title="No guests yet" text="Guest RSVPs will appear here when someone registers." />}
</div>
<div className="workspace-table-footer">{visibleGuests.length.toLocaleString()} RSVP{visibleGuests.length === 1 ? '' : 's'} · {visibleGuests.reduce((sum, g) => sum + (g.party_size ?? 1), 0).toLocaleString()} people · {visibleCheckedIn.toLocaleString()} checked in</div>
</div>
{declines.length > 0 && <div className="workspace-card workspace-table-card"><div className="workspace-table-wrap"><table className="workspace-table"><thead><tr><th>CAN’T ATTEND ({declines.length})</th><th>EVENT</th><th>REPLIED</th></tr></thead><tbody>{declines.map((d) => <tr key={d.id}><td><strong>{d.guest_name}</strong>{d.guest_email && <small> · {d.guest_email}</small>}</td><td>{eventNames.get(d.event_id) ?? 'Event'}</td><td>{formatDate(d.created_at)}</td></tr>)}</tbody></table></div></div>}
</section>}
          {tab === 'Check-in' && (checkInOnly
            ? checkInEventId && events.some((event) => event.id === checkInEventId)
              ? <CheckInPage key={checkInEventId} events={events} guests={guests} currentEventId={checkInEventId} result={checkResult} onCheckIn={checkIn} scanning={scannerEnabled} onScanning={setScannerEnabled} />
              : <section className="workspace-page"><EmptyState title="Event unavailable" text="Select an event before starting check-in." action={<Link className="workspace-outline" href={checkInBackHref}><ArrowLeft size={15} /> Back to events</Link>} /></section>
            : <CheckInEventPicker events={events} guestCounts={guestCounts} />)}
        </>}
      </div>
    </main>
    {dialog === 'client' && owner && <Modal title="Add a client" onClose={() => setDialog(null)}><form className="workspace-form" onSubmit={createClientRecord}><p className="workspace-form-intro">Add the client’s details. They can activate their portal by creating an account with this email address.</p><label>Client name<input name="name" required minLength={2} maxLength={120} autoComplete="name" placeholder="e.g. Morgan Lee" /></label><label>Email address<input name="email" type="email" required maxLength={320} autoComplete="email" placeholder="morgan@company.com" /></label><label>Phone number <span>(optional)</span><input name="phone" maxLength={40} autoComplete="tel" placeholder="+63 917 000 0000" /></label><div className="workspace-modal-actions"><button className="workspace-outline" type="button" onClick={() => setDialog(null)}>Cancel</button><button className="workspace-primary" type="submit" disabled={saving}>{saving ? <LoaderCircle className="auth-spinner" size={16} /> : <><Plus size={15} /> Add client</>}</button></div></form></Modal>}
    {dialog === 'event' && !locked && <Modal title="Create an event" onClose={() => setDialog(null)} wide><form className="workspace-form" onSubmit={createEventRecord}><p className="workspace-form-intro">Choose a client and event details. Published events can be shared publicly for RSVP and ticket creation.</p><div className="workspace-form-grid"><label className="field-span">Event name<input name="title" required minLength={2} maxLength={160} placeholder="e.g. Annual partner celebration" /></label>{owner && <label className="field-span">Client<select name="client_id" required defaultValue=""><option value="" disabled>Select a client</option>{clients.filter((item) => item.status !== 'archived').map((item) => <option key={item.id} value={item.id}>{item.name} — {item.email}</option>)}</select></label>}<label className="field-span">Celebrant name <span>(shown on the invitation)</span><input name="celebrant_name" maxLength={120} placeholder="e.g. Sofia Reyes" /></label><label className="field-span">Invitation icon shows<select name="icon_display" defaultValue="celebrant"><option value="celebrant">Celebrant name</option><option value="event">Event name</option><option value="initials">Initials</option></select></label><label>Event type<select name="event_type" value={newEventType} onChange={(e) => { setNewEventType(e.target.value); setAccent('') }}>{['Birthday','Wedding','Christening','Debut','Corporate','Seminar','Conference','Other'].map((type) => <option key={type}>{type}</option>)}</select></label><label>Date<input name="event_date" type="date" required min={new Date().toISOString().slice(0, 10)} /></label><label>Time<input name="event_time" type="time" /></label><label>Guest capacity<input name="capacity" type="number" min="1" max="100000" defaultValue="150" required /></label><label className="field-span">Occasion text <span>(shown under the invitation icon)</span><input name="occasion_label" maxLength={24} placeholder="e.g. Debut, 1st Birthday" /></label><label className="field-span">Invitation style<select name="theme_style" value={newStyle} onChange={(e) => { setNewStyle(e.target.value); setAccent('') }}>{STYLE_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select></label><div className="field-span"><AccentPicker eventType={newEventType} style={newStyle} value={accent} onChange={setAccent} /></div><label className="field-span">Venue name<input name="venue" maxLength={240} placeholder="e.g. Manila Hotel" /></label><label className="field-span">Venue address <span>(used for the Maps link)</span><input name="venue_address" maxLength={300} placeholder="Street, city" /></label><label className="field-span">Description<textarea name="description" rows={3} maxLength={4000} placeholder="A few words about the event" /></label><label className="field-span">Initial status<select name="status" defaultValue="draft"><option value="draft">Save as draft</option><option value="published">Publish immediately</option></select></label></div><div className="workspace-modal-actions"><button className="workspace-outline" type="button" onClick={() => setDialog(null)}>Cancel</button><button className="workspace-primary" type="submit" disabled={saving || (owner && clients.every((item) => item.status === 'archived'))}>{saving ? <LoaderCircle className="auth-spinner" size={16} /> : <><Plus size={15} /> Save event</>}</button></div></form></Modal>}
    <WelcomeTour userId={userId} scope="client-workspace-v2" steps={clientTourSteps} disabled={locked || !showWelcomeTour} onStepChange={changeTourStep} />
  </div>
}

function Overview({ owner, profile, clients, events, guests, onNewEvent, onTab }: { owner: boolean; profile: Profile; clients: Client[]; events: Event[]; guests: Guest[]; onNewEvent: () => void; onTab: (tab: Tab) => void }) {
  const upcoming = events.filter((event) => event.status === 'published').sort((a, b) => a.event_date.localeCompare(b.event_date)).slice(0, 4)
  const checkedIn = guests.filter((guest) => guest.checked_in_at).length
  const guestCounts = guests.reduce((counts, guest) => {
    counts.set(guest.event_id, (counts.get(guest.event_id) ?? 0) + 1)
    return counts
  }, new Map<string, number>())
  const stats = [
    { label: 'Total events', value: events.length, detail: 'Across your account', icon: CalendarDays },
    { label: owner ? 'Clients' : 'Registered guests', value: owner ? clients.length : guests.length, detail: owner ? 'Client accounts' : 'RSVPs across all events', icon: owner ? Users : UserRound },
    { label: 'Published events', value: events.filter((event) => event.status === 'published').length, detail: 'Open invitations', icon: TicketCheck },
    { label: 'Guests checked in', value: checkedIn, detail: 'Across all your events', icon: CheckCircle2 },
  ]

  return <section className="workspace-page">
    <div className="workspace-welcome">
      <div>
        <div className="workspace-eyebrow">{owner ? 'WORKSPACE OVERVIEW' : 'YOUR EVENT PORTAL'}</div>
        <h2>{owner ? 'Your events, all in one place.' : `Welcome${profile.display_name ? `, ${profile.display_name.split(' ')[0]}` : ' back'}.`}</h2>
        <p>{owner ? 'A live overview of clients, invitations, and guest arrivals.' : 'Keep an eye on your events and the people joining you.'}</p>
      </div>
      <button className="workspace-primary" onClick={onNewEvent}><Plus size={16} /> Create event</button>
    </div>
    <div className="workspace-stats">
      {stats.map(({ label, value, detail, icon: Icon }) => <article key={label} className="workspace-stat">
        <div className="workspace-stat-label">{label}<span><Icon size={18} /></span></div>
        <strong>{value.toLocaleString()}</strong>
        <small>{detail}</small>
      </article>)}
    </div>
    <div className="workspace-dashboard-grid">
      <section className="workspace-card workspace-upcoming">
        <div className="workspace-card-heading">
          <div><h3>Upcoming events</h3><p>Published invitations open for RSVP.</p></div>
          <button className="workspace-link-button" onClick={() => onTab('Events')}>View all <ArrowRight size={14} /></button>
        </div>
        {upcoming.length ? upcoming.map((event) => {
          const rsvpCount = guestCounts.get(event.id) ?? 0
          return <article className="workspace-upcoming-row" key={event.id}>
            <span className="workspace-event-icon"><CalendarDays size={18} /></span>
            <span>
              <strong>{event.title}</strong>
              <small>{formatDate(event.event_date)} · {event.venue || 'Venue to be announced'}</small>
            </span>
            <span className="workspace-event-guest-count" aria-label={`${rsvpCount} RSVPs for ${event.title}`}>{rsvpCount.toLocaleString()} RSVP{rsvpCount === 1 ? '' : 's'}</span>
            <Link href={`/e/${event.slug}`} target="_blank" rel="noreferrer" aria-label={`Open public invitation for ${event.title}`} className="workspace-icon-button"><ArrowRight size={16} /></Link>
          </article>
        }) : <EmptyState title="No published events yet" text="Create your first event and publish its RSVP page when it is ready." action={<button className="workspace-outline" onClick={onNewEvent}><Plus size={15} /> Create an event</button>} />}
      </section>
      <aside className="workspace-card workspace-quick-card">
        <span className="workspace-quick-icon"><QrCode size={19} /></span>
        <div className="workspace-eyebrow">GUEST MANAGEMENT</div>
        <h3>Every arrival,<br />ready to welcome.</h3>
        <p>RSVPs automatically receive a QR ticket. Scan the code at the door to check guests in.</p>
        <button className="workspace-quick-link" onClick={() => onTab('Check-in')}>Open check-in <ArrowRight size={14} /></button>
      </aside>
    </div>
  </section>
}

function CheckInEventPicker({ events, guestCounts }: { events: Event[]; guestCounts: Map<string, number> }) {
  const [query, setQuery] = useState('')
  const search = query.trim().toLowerCase()
  const matchingEvents = events
    .filter((event) => `${event.title} ${event.venue}`.toLowerCase().includes(search))
    .sort((a, b) => (guestCounts.get(b.id) ?? 0) - (guestCounts.get(a.id) ?? 0) || a.event_date.localeCompare(b.event_date))

  return <section className="workspace-page" data-tour="checkin-picker">
    <PageHeading eyebrow="EVENT CHECK-IN" title="Choose an event" description="Check guests in for one event at a time." />
    <SearchBar value={query} onChange={setQuery} placeholder="Search events by name or venue" />
    {matchingEvents.length ? <div className="workspace-card workspace-upcoming">{matchingEvents.map((event, index) => <article className="workspace-upcoming-row" key={event.id}><span className="workspace-event-icon"><CalendarDays size={18} /></span><span><strong>{event.title}</strong><small>{formatDate(event.event_date)} · {event.venue || 'Venue to be announced'}</small></span><span className="workspace-event-guest-count">Guests: {(guestCounts.get(event.id) ?? 0).toLocaleString()}</span><Link className="workspace-primary" data-tour={index === 0 ? 'checkin-open-first' : undefined} href={`/events/${event.id}/check-in?returnTo=Check-in`}><QrCode size={15} /> Open check-in</Link></article>)}</div> : events.length ? <EmptyState title="No matching events" text="Try another event name or venue." /> : <EmptyState title="No events yet" text="Create an event before checking in guests." />}
  </section>
}

function CheckInPage({ events, guests, currentEventId, result, onCheckIn, scanning, onScanning }: { events: Event[]; guests: Guest[]; currentEventId: string; result: { state: string; guest?: string; event?: string } | null; onCheckIn: (code: string, eventId: string) => Promise<void>; scanning: boolean; onScanning: (value: boolean) => void }) {
  const [code, setCode] = useState('')
  const [arrivalQuery, setArrivalQuery] = useState('')
  const [verifying, setVerifying] = useState(false)
  const [cameraError, setCameraError] = useState('')
  const [localTimeReady, setLocalTimeReady] = useState(false)
  const eventGuests = guests.filter((guest) => guest.event_id === currentEventId)
  const checkedIn = eventGuests.filter((guest) => guest.checked_in_at).length
  const currentEvent = events.find((event) => event.id === currentEventId)
  const ref = useRef<HTMLVideoElement>(null)
  const stats = [{ label: 'Registered guests', value: eventGuests.length }, { label: 'Checked in', value: checkedIn }, { label: 'Not yet arrived', value: eventGuests.length - checkedIn }, { label: 'Attendance', value: eventGuests.length ? `${Math.round(checkedIn / eventGuests.length * 100)}%` : '0%' }]
  useEffect(() => setLocalTimeReady(true), [])
  const arrivalSearch = arrivalQuery.trim().toLowerCase()
  const arrivals = eventGuests
    .filter((guest) => guest.checked_in_at)
    .sort((a, b) => (b.checked_in_at ?? '').localeCompare(a.checked_in_at ?? ''))
    .filter((guest) => `${guest.guest_name} ${events.find((event) => event.id === guest.event_id)?.title ?? ''}`.toLowerCase().includes(arrivalSearch))
  const visibleArrivals = arrivalSearch ? arrivals : arrivals.slice(0, 5)

  const verifyTicket = useCallback(async (ticketCode: string) => {
    setVerifying(true)
    try {
      await onCheckIn(ticketCode, currentEventId)
    } finally {
      setVerifying(false)
    }
  }, [currentEventId, onCheckIn])

  useEffect(() => {
    if (!scanning) return
    let stream: MediaStream | undefined
    let timer: ReturnType<typeof setInterval> | undefined
    let running = true
    let processing = false
    setCameraError('')
    const setup = async () => {
      const Detector = (window as Window & { BarcodeDetector?: new (options?: { formats: string[] }) => { detect: (source: HTMLVideoElement) => Promise<{ rawValue: string }[]> } }).BarcodeDetector
      if (!Detector || !navigator.mediaDevices?.getUserMedia) {
        setCameraError('QR scanning is not supported on this device. Enter the ticket code manually.')
        onScanning(false)
        return
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false })
        if (!running || !ref.current) { stream.getTracks().forEach((track) => track.stop()); return }
        ref.current.srcObject = stream
        await ref.current.play()
        const detector = new Detector({ formats: ['qr_code'] })
        timer = setInterval(async () => {
          if (!running || processing || !ref.current || ref.current.readyState < 2) return
          processing = true
          try {
            const codes = await detector.detect(ref.current)
            if (!running) return
            if (codes[0]?.rawValue) {
              onScanning(false)
              void verifyTicket(codes[0].rawValue).finally(() => { processing = false })
              return
            }
          } catch { /* Ignore a frame the scanner cannot decode. */ }
          processing = false
        }, 450)
      } catch {
        setCameraError('Could not access the camera. Check camera permissions or enter the ticket code manually.')
        onScanning(false)
      }
    }
    void setup()
    return () => { running = false; if (timer) clearInterval(timer); stream?.getTracks().forEach((track) => track.stop()) }
  }, [scanning, onScanning, verifyTicket])

  const formSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!code.trim() || verifying) return
    void verifyTicket(code)
    setCode('')
  }
  return (
    <section className="workspace-page">
      <PageHeading eyebrow="ON THE DOOR, IN REAL TIME" title="Check-in" description="Scan a ticket QR code or enter its ticket link to welcome your guest." />
      <div className="workspace-checkin-stats">{stats.map((item) => <div key={item.label}><span>{item.label}</span><strong>{typeof item.value === 'number' ? item.value.toLocaleString() : item.value}</strong></div>)}</div>
      <div className="workspace-dashboard-grid checkin-grid">
        <section className="workspace-card workspace-scanner" data-tour="checkin-scanner">
          <div className="workspace-card-heading"><div><h3>Ticket scanner</h3><p>Use the device camera to scan a guest ticket.</p></div><span className={`workspace-status ${verifying ? 'status-pending' : scanning ? 'status-live' : 'status-muted'}`}><i />{verifying ? 'Verifying ticket' : scanning ? 'Camera active' : 'Ready'}</span></div>
          <div className="workspace-camera"><video ref={ref} aria-label="Live camera view for scanning guest tickets" playsInline muted className={scanning ? 'camera-video active' : 'camera-video'} />{!scanning && <div className="camera-placeholder"><span><QrCode size={35} /></span><strong>Scan a ticket QR code</strong><small>Camera access is only used while scanning.</small></div>}<div className="camera-frame" aria-hidden="true"><i /><i /><i /><i /></div></div>
          {cameraError && <p className="workspace-scanner-error" role="alert">{cameraError}</p>}
          {result && !scanning && <div className={`workspace-result ${result.state === 'checked_in' ? 'result-checked_in' : 'result-invalid'}`} role="status">
            <span>{result.state === 'checked_in' ? <CheckCircle2 size={19} /> : <X size={19} />}</span>
            <div>
              <strong>{result.state === 'checked_in' ? 'PASS · Guest checked in' : result.state === 'already_checked_in' ? 'FAILED · Already checked in' : result.state === 'wrong_event' ? 'FAILED · Wrong event' : 'FAILED · Ticket not found'}</strong>
              {result.guest && <small>{result.guest}{result.event ? ` · ${result.event}` : ''}</small>}
            </div>
          </div>}
          <button className="workspace-outline" disabled={verifying} onClick={() => onScanning(!scanning)}>{verifying ? <><LoaderCircle className="auth-spinner" size={15} /> Verifying</> : scanning ? 'Stop camera' : result?.state === 'checked_in' ? 'Scan next ticket' : result ? 'Retry scan' : 'Start camera'}</button>
        </section>
        <section className="workspace-card workspace-manual" data-tour="checkin-manual">
          <span className="workspace-quick-icon"><TicketCheck size={19} /></span>
          <h3>Manual check-in</h3>
          <p>Enter a ticket UUID or paste its ticket URL if you cannot scan the QR code.</p>
          <form className="workspace-manual-form" onSubmit={formSubmit}>
            <label className="sr-only" htmlFor="ticket-code">Ticket code or link</label>
            <input id="ticket-code" value={code} onChange={(event) => setCode(event.target.value)} placeholder="Paste ticket code or URL" />
            <button className="workspace-primary" type="submit" disabled={!code.trim() || verifying}>{verifying ? <><LoaderCircle className="auth-spinner" size={15} /> Verifying</> : 'Verify ticket'}</button>
          </form>
          <div className="workspace-scanner-note"><ShieldCheck size={15} /> Tickets are checked against this event’s records.</div>
        </section>
      </div>
      <section className="workspace-card workspace-recent">
        <div className="workspace-card-heading"><div><h3>Recent arrivals</h3><p>Latest guest check-ins for this event.</p></div></div>
        <SearchBar value={arrivalQuery} onChange={setArrivalQuery} placeholder="Search arrivals by guest or event" />
        {visibleArrivals.map((guest) => <div className="workspace-arrival" key={guest.id}>
          <span className="workspace-avatar avatar-mint">{initials(guest.guest_name)}</span>
          <strong>{guest.guest_name}</strong>
          <span>{events.find((event) => event.id === guest.event_id)?.title ?? 'Event'}</span>
          <time dateTime={guest.checked_in_at!}>{localTimeReady ? new Date(guest.checked_in_at!).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : '—'}</time>
        </div>)}
        {eventGuests.length === 0
          ? <EmptyState
            title="No guests registered yet"
            text={currentEvent?.status === 'published' ? 'Share the invitation link to start collecting RSVPs.' : 'Publish this event to start collecting RSVPs.'}
            action={currentEvent?.status === 'published' ? <Link className="workspace-outline" href={`/e/${currentEvent.slug}`} target="_blank" rel="noreferrer">Open invitation</Link> : undefined}
          />
          : checkedIn === 0 ? <p className="workspace-no-arrivals">No guests have checked in yet.</p>
            : visibleArrivals.length === 0 ? <p className="workspace-no-arrivals">No arrivals match your search.</p>
              : null}
      </section>
    </section>
  )
}

function PageHeading({ eyebrow, title, description, action }: { eyebrow: string; title: string; description: string; action?: React.ReactNode }) {
  return <div className="workspace-page-heading"><div><div className="workspace-eyebrow">{eyebrow}</div><h2>{title}</h2><p>{description}</p></div>{action}</div>
}

function SearchBar({ value, onChange, placeholder, tourTarget }: { value: string; onChange: (value: string) => void; placeholder: string; tourTarget?: string }) {
  return <label className="workspace-search" data-tour={tourTarget}><Search size={17} /><input value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} /><span>Filter</span></label>
}

function EmptyState({ title, text, action }: { title: string; text: string; action?: React.ReactNode }) {
  return <div className="workspace-empty"><span><CalendarDays size={20} /></span><strong>{title}</strong><p>{text}</p>{action}</div>
}

function Modal({ title, onClose, children, wide = false }: { title: string; onClose: () => void; children: React.ReactNode; wide?: boolean }) {
  return <div className="workspace-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}><section role="dialog" aria-modal="true" aria-labelledby="workspace-modal-title" className={`workspace-modal ${wide ? 'workspace-modal-wide' : ''}`}><header><h2 id="workspace-modal-title">{title}</h2><button onClick={onClose} aria-label="Close dialog"><X size={18} /></button></header>{children}</section></div>
}

function clientName(clientId: string, clients: Client[]) { return clients.find((client) => client.id === clientId)?.name ?? 'Client account' }
function initials(value: string) { return value.split(/[\s@._-]+/).filter(Boolean).slice(0, 2).map((part) => part[0]?.toUpperCase()).join('') || 'HZ' }
function formatDate(value: string) {
  const date = /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T00:00:00`) : new Date(value)
  return date.toLocaleDateString('en', { month: 'short', day: 'numeric', year: 'numeric' })
}
