'use client'

import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowRightLeft, Building2, Check, CircleUserRound, Copy, DoorOpen, Eye, KeyRound, LoaderCircle, MessageSquareText, Plus, Power, Search, ShieldCheck, Users, X } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import AppLogo from '@/components/app-logo'
import WelcomeTour, { type WelcomeTourStep } from '@/components/welcome-tour'

type Client = {
  id: string
  name: string
  email: string
  phone: string | null
  status: string
  linked_user_id: string | null
  created_by: string
  created_at: string
  updated_at?: string | null
  company?: string | null
  notes?: string | null
  deactivated_at?: string | null
}

type EventRow = { id: string; client_id: string; title: string; event_date: string | null; status: string }

type PendingSignup = { id: string; display_name: string | null; email: string; created_at: string }

type Props = {
  ownerId: string
  ownerName: string
  ownerEmail: string
  initialClients: Client[]
  events: EventRow[]
  registrations: { event_id: string }[]
  pending?: PendingSignup[]
}

const ownerTourSteps: WelcomeTourStep[] = [
  { title: 'Welcome to the owner console', description: 'This private area gives you a high-level view of client accounts and portal access.', targets: ['[data-tour="owner-navigation"]'] },
  { title: 'Review account activity', description: 'These summary cards show how many client records and active or linked workspaces you manage.', targets: ['[data-tour="owner-metrics"]'] },
  { title: 'Activate new sign-ups', description: 'When a user signs up without an assigned client workspace, their request appears here. Activate the correct account to grant access.', targets: ['[data-tour="owner-pending"]', '[data-tour="owner-welcome"]'] },
  { title: 'Add and find clients', description: 'Create a client record and login together, then search the directory to open a client record or view their workspace.', targets: ['[data-tour="owner-add-client"]', '[data-tour="owner-client-directory"]'] },
  { title: 'Handle support requests', description: 'Open Support inbox to read requests. Telegram alerts contain only a reference; private user details stay in this owner-only console.', targets: ['[data-tour="owner-support-inbox"]'] },
  { title: 'Manage account access carefully', description: 'Client controls let you reset access, deactivate or reactivate an account, and transfer a workspace. A transfer removes the current login’s access.', targets: ['[data-tour="owner-client-directory"]'] },
]

export default function AdminPortal({ ownerId, ownerName, ownerEmail, initialClients, events, registrations, pending: initialPending = [] }: Props) {
  const router = useRouter()
  const supabase = createClient()
  const [clients, setClients] = useState(initialClients)
  const [search, setSearch] = useState('')
  useEffect(() => setClients(initialClients), [initialClients])
  const [createOpen, setCreateOpen] = useState(false)
  const [transferClient, setTransferClient] = useState<Client | null>(null)
  const [busy, setBusy] = useState(false)
  const [selected, setSelected] = useState<Client | null>(null)
  const [created, setCreated] = useState<{ client: Client; password: string | null; emailed?: boolean } | null>(null)
  const [pending, setPending] = useState(initialPending)
  useEffect(() => setPending(initialPending), [initialPending])
  const [passwords, setPasswords] = useState<Record<string, string>>({})
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null)

  const visibleClients = useMemo(() => {
    const term = search.trim().toLowerCase()
    if (!term) return clients
    return clients.filter((client) => `${client.name} ${client.email} ${client.phone ?? ''}`.toLowerCase().includes(term))
  }, [clients, search])
  const activeCount = clients.filter((client) => client.status === 'active' || client.status === 'invited').length
  const linkedCount = clients.filter((client) => client.linked_user_id !== null).length

  async function api(url: string, method: string, body: unknown) {
    const res = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    const json = await res.json().catch(() => ({}))
    return res.ok ? { data: json, error: null } : { data: null, error: String(json.error ?? 'Something went wrong.') }
  }

  function applyClient(next: Client) {
    setClients((current) => current.some((c) => c.id === next.id) ? current.map((c) => c.id === next.id ? next : c) : [next, ...current])
    setSelected((current) => current && current.id === next.id ? next : current)
  }

  async function createClientRecord(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    setNotice(null)
    const form = Object.fromEntries(new FormData(event.currentTarget))
    const { data, error } = await api('/api/admin/clients', 'POST', form)
    setBusy(false)
    if (error) { setNotice({ type: 'error', text: error }); return }
    applyClient(data.client)
    if (data.password) setPasswords((current) => ({ ...current, [data.client.id]: data.password }))
    setPending((current) => current.filter((p) => p.email.toLowerCase() !== data.client.email.toLowerCase()))
    setCreateOpen(false)
    setCreated({ client: data.client, password: data.password ?? null })
    router.refresh()
  }

  async function activateSignup(person: PendingSignup) {
    if (busy) return
    setBusy(true)
    setNotice(null)
    const { data, error } = await api('/api/admin/clients', 'POST', { name: person.display_name || person.email.split('@')[0], email: person.email })
    setBusy(false)
    if (error) { setNotice({ type: 'error', text: error }); return }
    applyClient(data.client)
    setPending((current) => current.filter((p) => p.id !== person.id))
    setCreated({ client: data.client, password: null, emailed: Boolean(data.emailed) })
    router.refresh()
  }

  async function saveClient(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!selected || busy) return
    setBusy(true)
    setNotice(null)
    const form = Object.fromEntries(new FormData(event.currentTarget))
    const { data, error } = await api(`/api/admin/clients/${selected.id}`, 'PATCH', { action: 'update', ...form })
    setBusy(false)
    if (error) { setNotice({ type: 'error', text: error }); return }
    applyClient(data.client)
    setNotice({ type: 'success', text: 'Client details saved.' })
    router.refresh()
  }

  async function setPassword(client: Client, custom: string) {
    if (busy) return
    setBusy(true)
    setNotice(null)
    const { data, error } = await api(`/api/admin/clients/${client.id}`, 'PATCH', { action: 'set_password', password: custom })
    setBusy(false)
    if (error) { setNotice({ type: 'error', text: error }); return }
    applyClient(data.client)
    setPasswords((current) => ({ ...current, [client.id]: data.password }))
    router.refresh()
  }

  async function setActive(client: Client, active: boolean) {
    const verb = active ? 'Reactivate' : 'Deactivate'
    if (!window.confirm(`${verb} ${client.name}'s account?${active ? '' : ' They will no longer be able to sign in. Their events and guest data stay intact.'}`)) return
    setBusy(true)
    setNotice(null)
    const { data, error } = await api(`/api/admin/clients/${client.id}`, 'PATCH', { action: active ? 'reactivate' : 'deactivate' })
    setBusy(false)
    if (error) { setNotice({ type: 'error', text: error }); return }
    applyClient(data.client)
    setNotice({ type: 'success', text: `${client.name}'s account was ${active ? 'reactivated' : 'deactivated'}.` })
    router.refresh()
  }

  async function transferAccount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!transferClient || busy) return
    const form = new FormData(event.currentTarget)
    const email = String(form.get('email') ?? '').trim().toLowerCase()
    if (email === transferClient.email.toLowerCase()) {
      setNotice({ type: 'error', text: 'Enter a different recipient email to transfer this client account.' })
      return
    }
    setBusy(true)
    setNotice(null)
    const { error } = await supabase.rpc('transfer_client_account', {
      p_client_id: transferClient.id,
      p_target_email: email,
    })
    setBusy(false)
    if (error) {
      const detail = error.message.toLowerCase()
      const text = detail.includes('already has client access')
        ? 'That login already has a different client workspace. Each login can be linked to only one client.'
        : detail.includes('clients_unique_email_ci_idx') || detail.includes('duplicate key')
          ? 'That email is already assigned to another client record.'
          : detail.includes('owner access')
            ? 'Owner access is required to transfer client accounts.'
            : 'We could not transfer this account. Confirm the client and recipient details, then try again.'
      setNotice({ type: 'error', text })
      return
    }
    setTransferClient(null)
    setNotice({ type: 'success', text: `Portal access for ${transferClient.name} was transferred to ${email}. If they do not have an account yet, access will activate after they sign up and verify that email.` })
    router.refresh()
  }

  return <main className="admin-shell">
    <aside className="admin-rail" data-tour="owner-navigation">
      <a className="admin-brand" href="/admin" aria-label="HZ Digital owner administration">
        <AppLogo className="admin-brand-mark" />
        <span><strong>HZ DIGITAL</strong><small>OWNER CONSOLE</small></span>
      </a>
      <div className="admin-rail-label">MANAGEMENT</div>
      <div className="admin-nav-item active"><Users size={17} /><span>Client accounts</span><span className="admin-nav-count">{clients.length}</span></div>
      <a className="admin-nav-link" href="/admin/support" aria-label="Support inbox" data-tour="owner-support-inbox"><MessageSquareText size={17} /><span>Support inbox</span></a>
      <div className="admin-rail-bottom">
        <div className="admin-security-note"><ShieldCheck size={16} /><strong>Owner access</strong><p>This private console is restricted to the designated HZ Digital owner account.</p></div>
        <div className="admin-account"><span className="admin-avatar">{initials(ownerName)}</span><span className="admin-account-copy"><strong>{ownerName}</strong><small>{ownerEmail}</small></span><form action="/auth/signout" method="post"><button type="submit" aria-label="Sign out" title="Sign out"><DoorOpen size={17} /></button></form></div>
      </div>
    </aside>

    <section className="admin-main">
      <header className="admin-topbar"><div><span className="admin-eyebrow">HZ EVENTS / OWNER ADMINISTRATION</span><h1>Client accounts</h1></div><span className="admin-owner-badge"><ShieldCheck size={14} /> OWNER</span></header>
      <div className="admin-content">
        <div className="admin-welcome" data-tour="owner-welcome"><div><p>OWNER CONSOLE</p><h2>Good to see you, {ownerName.split(' ')[0]}.</h2><span>Manage every client workspace and transfer portal access from one place.</span></div><button type="button" className="admin-primary" data-tour="owner-add-client" onClick={() => { setCreateOpen(true); setNotice(null) }}><Plus size={16} /> Add client</button></div>

        {notice && <div className={`admin-notice ${notice.type}`} role="status"><span>{notice.type === 'success' ? <Check size={15} /> : <X size={15} />}{notice.text}</span><button type="button" onClick={() => setNotice(null)} aria-label="Dismiss notification"><X size={15} /></button></div>}

        <div className="admin-stats" aria-label="Client account summary" data-tour="owner-metrics">
          <article className="admin-stat"><span className="admin-stat-icon"><Users size={17} /></span><div><small>ALL CLIENTS</small><strong>{clients.length}</strong><span>Every client record</span></div></article>
          <article className="admin-stat"><span className="admin-stat-icon sage"><Building2 size={17} /></span><div><small>ACTIVE WORKSPACES</small><strong>{activeCount}</strong><span>Not archived</span></div></article>
          <article className="admin-stat"><span className="admin-stat-icon gold"><KeyRound size={17} /></span><div><small>ACCOUNTS LINKED</small><strong>{linkedCount}</strong><span>One login per client</span></div></article>
        </div>

        {pending.length > 0 && <section className="admin-card admin-pending" data-tour="owner-pending"><div className="admin-card-heading"><div><span>WAITING FOR ACTIVATION</span><h3>New sign-ups ({pending.length})</h3><p>These people created a login on their own. Activate them to give access to a client workspace.</p></div></div>
          <ul className="admin-pending-list">{pending.map((person) => <li key={person.id}><span className="admin-client-avatar">{initials(person.display_name || person.email)}</span><span><strong>{person.display_name || person.email.split('@')[0]}</strong><small>{person.email} · signed up {formatDate(person.created_at)}</small></span><button type="button" className="admin-primary" disabled={busy} onClick={() => void activateSignup(person)}><Check size={14} /> Activate</button></li>)}</ul>
        </section>}

        <section className="admin-card" data-tour="owner-client-directory">
          <div className="admin-card-heading"><div><span>DIRECTORY</span><h3>All client accounts</h3><p>Client records, portal status, and account handoff controls.</p></div><label className="admin-search"><Search size={15} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search clients" aria-label="Search clients" /></label></div>
          <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>CLIENT</th><th>PORTAL ACCESS</th><th>ADDED</th><th>ACCOUNT CONTROL</th><th /></tr></thead><tbody>
            {visibleClients.map((client) => <tr key={client.id}>
              <td><div className="admin-client-cell" role="button" tabIndex={0} onClick={() => { setSelected(client); setNotice(null) }}><span className="admin-client-avatar">{initials(client.name)}</span><span><strong>{client.name}</strong><small>{client.email}{client.phone ? ` · ${client.phone}` : ''}{client.company ? ` · ${client.company}` : ''}</small></span></div></td>
              <td><span className={`admin-status ${statusClass(client)}`}><i />{statusLabel(client)}</span></td>
              <td>{formatDate(client.created_at)}</td>
              <td><a className="admin-transfer-button" href={`/admin/clients/${client.id}`}><Eye size={14} /> View workspace</a></td>
              <td><button type="button" className="admin-archive-button admin-view-button" onClick={() => { setSelected(client); setNotice(null) }} aria-label={`View and edit ${client.name}`} title="View / edit"><Eye size={15} /></button></td>
            </tr>)}
          </tbody></table>
          {visibleClients.length === 0 && <div className="admin-empty"><span><CircleUserRound size={20} /></span><strong>{search ? 'No matching clients' : 'Your client list is ready'}</strong><p>{search ? 'Try a different name, email, or phone number.' : 'Add your first client to create a workspace record. They will activate their single account using the email you enter.'}</p>{!search && <button type="button" className="admin-primary" onClick={() => setCreateOpen(true)}><Plus size={15} /> Add client</button>}</div>}
          <div className="admin-table-footer">Showing {visibleClients.length} of {clients.length} client{clients.length === 1 ? '' : 's'}</div>
        </div>
        </section>
        <p className="admin-footnote"><ShieldCheck size={14} /> Client records and event data remain intact when account access is transferred. Payment collection is handled outside this portal.</p>
      </div>
    </section>

    {createOpen && <div className="admin-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) setCreateOpen(false) }}><section className="admin-modal" role="dialog" aria-modal="true" aria-labelledby="admin-create-title"><button className="admin-modal-close" type="button" onClick={() => setCreateOpen(false)} aria-label="Close dialog"><X size={17} /></button><span className="admin-modal-icon"><Users size={18} /></span><span className="admin-eyebrow">CLIENT DIRECTORY</span><h2 id="admin-create-title">Add a client</h2><p>Creates the client record and its login together. You will see the password right after.</p><form className="admin-form" onSubmit={createClientRecord}><label>Client name<input name="name" autoComplete="off" required minLength={2} maxLength={120} placeholder="e.g. Morgan Lee" /></label><label>Client email (their login)<input name="email" type="email" autoComplete="off" required maxLength={320} placeholder="morgan@company.com" /></label><label>Phone <span>(optional)</span><input name="phone" type="tel" autoComplete="off" maxLength={40} placeholder="+63 900 000 0000" /></label><label>Company / event name <span>(optional)</span><input name="company" autoComplete="off" maxLength={160} /></label><label>Password <span>(leave blank to auto-generate)</span><input name="password" type="text" autoComplete="off" minLength={8} maxLength={72} placeholder="At least 8 characters" /></label><label>Internal notes <span>(optional)</span><input name="notes" autoComplete="off" maxLength={500} /></label><div className="admin-modal-actions"><button type="button" className="admin-secondary" disabled={busy} onClick={() => setCreateOpen(false)}>Cancel</button><button type="submit" className="admin-primary" disabled={busy}>{busy ? <LoaderCircle className="admin-spinner" size={15} /> : <><Plus size={15} /> Create client + login</>}</button></div></form></section></div>}

    {transferClient && <div className="admin-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) setTransferClient(null) }}><section className="admin-modal" role="dialog" aria-modal="true" aria-labelledby="admin-transfer-title"><button className="admin-modal-close" type="button" onClick={() => setTransferClient(null)} aria-label="Close dialog"><X size={17} /></button><span className="admin-modal-icon transfer"><ArrowRightLeft size={18} /></span><span className="admin-eyebrow">ACCOUNT HANDOFF</span><h2 id="admin-transfer-title">Transfer {transferClient.name}</h2><p>Move this client portal and its existing data to the recipient’s email. A new login is linked after the recipient signs up and verifies that address.</p><form className="admin-form" onSubmit={transferAccount}><label>Recipient account email<input name="email" type="email" autoComplete="email" required maxLength={320} defaultValue={transferClient.email} placeholder="recipient@company.com" /></label><div className="admin-transfer-warning"><ShieldCheck size={15} /><span>This immediately removes the current login’s access. The recipient gets access after verification; a login already linked to another client cannot be assigned twice.</span></div><div className="admin-modal-actions"><button type="button" className="admin-secondary" disabled={busy} onClick={() => setTransferClient(null)}>Cancel</button><button type="submit" className="admin-primary" disabled={busy}>{busy ? <LoaderCircle className="admin-spinner" size={15} /> : <><ArrowRightLeft size={15} /> Transfer access</>}</button></div></form></section></div>}
    {created && <div className="admin-modal-backdrop"><section className="admin-modal" role="dialog" aria-modal="true"><button className="admin-modal-close" type="button" onClick={() => setCreated(null)} aria-label="Close dialog"><X size={17} /></button><span className="admin-modal-icon"><KeyRound size={18} /></span><span className="admin-eyebrow">CLIENT LOGIN READY</span><h2>{created.client.name}</h2>{created.password ? <><p>Share these sign-in details with your client. You can reopen the client any time to set a new password.</p><Credentials email={created.client.email} password={created.password} /></> : <p>{created.client.email} is now activated. They sign in with the password they chose when they signed up. {created.emailed ? 'We emailed them that their account is active, with a link to the site.' : 'The notification email could not be sent, so please tell them their account is active and share https://hz-event-platform.vercel.app'}</p>}<div className="admin-modal-actions"><button type="button" className="admin-primary" onClick={() => setCreated(null)}>Done</button></div></section></div>}

    {selected && <ClientDrawer key={selected.id} client={selected} busy={busy} password={passwords[selected.id]} events={events.filter((e) => e.client_id === selected.id)} registrations={registrations} onClose={() => setSelected(null)} onSave={saveClient} onSetPassword={(custom) => void setPassword(selected, custom)} onSetActive={(active) => void setActive(selected, active)} onTransfer={() => { setTransferClient(selected); setSelected(null) }} />}
    <WelcomeTour userId={ownerId} scope="owner-console-v2" steps={ownerTourSteps} />
  </main>
}

function Credentials({ email, password }: { email: string; password: string }) {
  const [copied, setCopied] = useState(false)
  const text = `Email: ${email}\nPassword: ${password}`
  return <div className="admin-credentials"><div><small>EMAIL</small><code>{email}</code></div><div><small>PASSWORD</small><code>{password}</code></div><button type="button" className="admin-secondary" onClick={() => { void navigator.clipboard?.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 1800) }}>{copied ? <><Check size={14} /> Copied</> : <><Copy size={14} /> Copy both</>}</button></div>
}

function ClientDrawer({ client, busy, password, events, registrations, onClose, onSave, onSetPassword, onSetActive, onTransfer }: {
  client: Client; busy: boolean; password?: string; events: EventRow[]; registrations: { event_id: string }[]
  onClose: () => void; onSave: (e: FormEvent<HTMLFormElement>) => void; onSetPassword: (custom: string) => void; onSetActive: (active: boolean) => void; onTransfer: () => void
}) {
  const [custom, setCustom] = useState('')
  const deactivated = client.status === 'deactivated'
  const guestCount = (eventId: string) => registrations.filter((r) => r.event_id === eventId).length
  return <div className="admin-drawer-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose() }}><aside className="admin-drawer" role="dialog" aria-modal="true" aria-label={`${client.name} details`}>
    <header><div><span className="admin-eyebrow">CLIENT DETAILS</span><h2>{client.name}</h2><span className={`admin-status ${statusClass(client)}`}><i />{statusLabel(client)}</span></div><button type="button" className="admin-modal-close" onClick={onClose} aria-label="Close"><X size={17} /></button></header>

    <form className="admin-form" onSubmit={onSave}>
      <h3>Profile</h3>
      <label>Name<input name="name" defaultValue={client.name} required minLength={2} maxLength={120} /></label>
      <label>Email (login)<input name="email" type="email" defaultValue={client.email} required maxLength={320} /></label>
      <label>Phone<input name="phone" defaultValue={client.phone ?? ''} maxLength={40} /></label>
      <label>Company / event name<input name="company" defaultValue={client.company ?? ''} maxLength={160} /></label>
      <label>Internal notes<input name="notes" defaultValue={client.notes ?? ''} maxLength={500} /></label>
      <button type="submit" className="admin-primary" disabled={busy}>{busy ? <LoaderCircle className="admin-spinner" size={15} /> : 'Save changes'}</button>
    </form>

    <section className="admin-drawer-section"><h3>Login & password</h3>
      {password ? <Credentials email={client.email} password={password} /> : <p className="admin-hint">{client.linked_user_id ? 'Passwords are stored as secure hashes, so an existing one cannot be read back. Set a new one below and it will be shown here.' : 'This client has no login yet. Set a password to create it.'}</p>}
      <div className="admin-inline-form"><input value={custom} onChange={(e) => setCustom(e.target.value)} placeholder="New password (blank = auto-generate)" minLength={8} maxLength={72} aria-label="New password" /><button type="button" className="admin-secondary" disabled={busy} onClick={() => { onSetPassword(custom.trim()); setCustom('') }}><KeyRound size={14} /> {client.linked_user_id ? 'Set / reset password' : 'Create login'}</button></div>
    </section>

    <section className="admin-drawer-section"><h3>Events ({events.length})</h3>
      {events.length === 0 ? <p className="admin-hint">No events yet.</p> : <ul className="admin-event-list">{events.map((e) => <li key={e.id}><strong>{e.title}</strong><small>{e.event_date ? formatDate(e.event_date) : 'No date'} · {e.status} · {guestCount(e.id)} guest{guestCount(e.id) === 1 ? '' : 's'}</small></li>)}</ul>}
    </section>

    <section className="admin-drawer-section"><h3>Account control</h3>
      <p className="admin-hint">{deactivated ? 'This account is deactivated and cannot sign in. Events and guest data are kept.' : 'After the event ends, deactivate the account to block sign-in. You can reactivate it any time.'}</p>
      <div className="admin-drawer-actions">
        <button type="button" className={deactivated ? 'admin-primary' : 'admin-danger'} disabled={busy} onClick={() => onSetActive(deactivated)}><Power size={14} /> {deactivated ? 'Reactivate account' : 'Deactivate account'}</button>
        <a className="admin-secondary" href={`/admin/clients/${client.id}`}><Eye size={14} /> View workspace</a>
        <button type="button" className="admin-secondary" onClick={onTransfer}><ArrowRightLeft size={14} /> Transfer to a new email</button>
      </div>
    </section>

    <section className="admin-drawer-section admin-meta"><h3>Record</h3>
      <dl><dt>Added</dt><dd>{formatDate(client.created_at)}</dd><dt>Last updated</dt><dd>{client.updated_at ? formatDate(client.updated_at) : '—'}</dd><dt>Deactivated</dt><dd>{client.deactivated_at ? formatDate(client.deactivated_at) : '—'}</dd><dt>Login linked</dt><dd>{client.linked_user_id ? 'Yes' : 'No'}</dd><dt>Client ID</dt><dd>{client.id}</dd></dl>
    </section>
  </aside></div>
}

function statusClass(c: Client) { return c.status === 'deactivated' ? 'archived' : c.status === 'archived' ? 'archived' : c.linked_user_id ? 'active' : 'pending' }
function statusLabel(c: Client) { return c.status === 'deactivated' ? 'Deactivated' : c.status === 'archived' ? 'Archived' : c.linked_user_id ? 'Active account' : 'No login yet' }

function initials(value: string) {
  return value.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase() || 'HZ'
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(value))
}
