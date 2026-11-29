'use client'

import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowRightLeft, Building2, Check, CircleUserRound, DoorOpen, KeyRound, LoaderCircle, Plus, Search, ShieldCheck, Users, X } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'

type Client = {
  id: string
  name: string
  email: string
  phone: string | null
  status: string
  linked_user_id: string | null
  created_by: string
  created_at: string
}

type Props = {
  ownerId: string
  ownerName: string
  ownerEmail: string
  initialClients: Client[]
}

export default function AdminPortal({ ownerId, ownerName, ownerEmail, initialClients }: Props) {
  const router = useRouter()
  const supabase = createClient()
  const [clients, setClients] = useState(initialClients)
  const [search, setSearch] = useState('')
  useEffect(() => setClients(initialClients), [initialClients])
  const [createOpen, setCreateOpen] = useState(false)
  const [transferClient, setTransferClient] = useState<Client | null>(null)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null)

  const visibleClients = useMemo(() => {
    const term = search.trim().toLowerCase()
    if (!term) return clients
    return clients.filter((client) => `${client.name} ${client.email} ${client.phone ?? ''}`.toLowerCase().includes(term))
  }, [clients, search])
  const activeCount = clients.filter((client) => client.status !== 'archived').length
  const linkedCount = clients.filter((client) => client.linked_user_id !== null).length

  async function createClientRecord(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    setNotice(null)
    const form = new FormData(event.currentTarget)
    const name = String(form.get('name') ?? '').trim()
    const email = String(form.get('email') ?? '').trim().toLowerCase()
    const phone = String(form.get('phone') ?? '').trim() || null
    const { error } = await supabase.from('clients').insert({
      name,
      email,
      phone,
      status: 'invited',
      created_by: ownerId,
    })
    setBusy(false)
    if (error) {
      setNotice({ type: 'error', text: error.code === '23505' ? 'A client account already uses that email address.' : 'The client record could not be created. Please check the details and try again.' })
      return
    }
    setCreateOpen(false)
    setNotice({ type: 'success', text: 'Client record created. The client can sign up with this email to activate their one account.' })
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

  async function toggleArchive(client: Client) {
    const nextStatus = client.status === 'archived' ? 'active' : 'archived'
    const action = nextStatus === 'archived' ? 'archive' : 'restore'
    if (!window.confirm(`${action === 'archive' ? 'Archive' : 'Restore'} ${client.name}'s client record?`)) return
    setNotice(null)
    const { error } = await supabase.from('clients').update({ status: nextStatus }).eq('id', client.id)
    if (error) {
      setNotice({ type: 'error', text: 'That client record could not be updated.' })
      return
    }
    setClients((current) => current.map((item) => item.id === client.id ? { ...item, status: nextStatus } : item))
    setNotice({ type: 'success', text: `${client.name} was ${action}d.` })
    router.refresh()
  }

  async function signOut() {
    await supabase.auth.signOut()
    router.replace('/login')
    router.refresh()
  }

  return <main className="admin-shell">
    <aside className="admin-rail">
      <a className="admin-brand" href="/admin" aria-label="HZ Digital owner administration">
        <span className="admin-brand-mark">HZ</span>
        <span><strong>HZ DIGITAL</strong><small>OWNER CONSOLE</small></span>
      </a>
      <div className="admin-rail-label">MANAGEMENT</div>
      <div className="admin-nav-item active"><Users size={17} /><span>Client accounts</span><span className="admin-nav-count">{clients.length}</span></div>
      <div className="admin-rail-bottom">
        <div className="admin-security-note"><ShieldCheck size={16} /><strong>Owner access</strong><p>This private console is restricted to the designated HZ Digital owner account.</p></div>
        <div className="admin-account"><span className="admin-avatar">{initials(ownerName)}</span><span className="admin-account-copy"><strong>{ownerName}</strong><small>{ownerEmail}</small></span><button type="button" onClick={signOut} aria-label="Sign out"><DoorOpen size={17} /></button></div>
      </div>
    </aside>

    <section className="admin-main">
      <header className="admin-topbar"><div><span className="admin-eyebrow">HZ EVENTS / OWNER ADMINISTRATION</span><h1>Client accounts</h1></div><span className="admin-owner-badge"><ShieldCheck size={14} /> OWNER</span></header>
      <div className="admin-content">
        <div className="admin-welcome"><div><p>OWNER CONSOLE</p><h2>Good to see you, {ownerName.split(' ')[0]}.</h2><span>Manage every client workspace and transfer portal access from one place.</span></div><button type="button" className="admin-primary" onClick={() => { setCreateOpen(true); setNotice(null) }}><Plus size={16} /> Add client</button></div>

        {notice && <div className={`admin-notice ${notice.type}`} role="status"><span>{notice.type === 'success' ? <Check size={15} /> : <X size={15} />}{notice.text}</span><button type="button" onClick={() => setNotice(null)} aria-label="Dismiss notification"><X size={15} /></button></div>}

        <div className="admin-stats" aria-label="Client account summary">
          <article className="admin-stat"><span className="admin-stat-icon"><Users size={17} /></span><div><small>ALL CLIENTS</small><strong>{clients.length}</strong><span>Every client record</span></div></article>
          <article className="admin-stat"><span className="admin-stat-icon sage"><Building2 size={17} /></span><div><small>ACTIVE WORKSPACES</small><strong>{activeCount}</strong><span>Not archived</span></div></article>
          <article className="admin-stat"><span className="admin-stat-icon gold"><KeyRound size={17} /></span><div><small>ACCOUNTS LINKED</small><strong>{linkedCount}</strong><span>One login per client</span></div></article>
        </div>

        <section className="admin-card">
          <div className="admin-card-heading"><div><span>DIRECTORY</span><h3>All client accounts</h3><p>Client records, portal status, and account handoff controls.</p></div><label className="admin-search"><Search size={15} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search clients" aria-label="Search clients" /></label></div>
          <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>CLIENT</th><th>PORTAL ACCESS</th><th>ADDED</th><th>ACCOUNT CONTROL</th><th /></tr></thead><tbody>
            {visibleClients.map((client) => <tr key={client.id}>
              <td><div className="admin-client-cell"><span className="admin-client-avatar">{initials(client.name)}</span><span><strong>{client.name}</strong><small>{client.email}{client.phone ? ` · ${client.phone}` : ''}</small></span></div></td>
              <td><span className={`admin-status ${client.status === 'archived' ? 'archived' : client.linked_user_id ? 'active' : 'pending'}`}><i />{client.status === 'archived' ? 'Archived' : client.linked_user_id ? 'Active account' : 'Ready to activate'}</span></td>
              <td>{formatDate(client.created_at)}</td>
              <td><button type="button" className="admin-transfer-button" onClick={() => { setTransferClient(client); setNotice(null) }}><ArrowRightLeft size={14} /> Transfer / sell access</button></td>
              <td><button type="button" className="admin-archive-button" onClick={() => void toggleArchive(client)} aria-label={`${client.status === 'archived' ? 'Restore' : 'Archive'} ${client.name}`} title={client.status === 'archived' ? 'Restore client' : 'Archive client'}>{client.status === 'archived' ? <Check size={15} /> : <X size={15} />}</button></td>
            </tr>)}
          </tbody></table>
          {visibleClients.length === 0 && <div className="admin-empty"><span><CircleUserRound size={20} /></span><strong>{search ? 'No matching clients' : 'Your client list is ready'}</strong><p>{search ? 'Try a different name, email, or phone number.' : 'Add your first client to create a workspace record. They will activate their single account using the email you enter.'}</p>{!search && <button type="button" className="admin-primary" onClick={() => setCreateOpen(true)}><Plus size={15} /> Add client</button>}</div>}
          <div className="admin-table-footer">Showing {visibleClients.length} of {clients.length} client{clients.length === 1 ? '' : 's'}</div>
        </div>
        </section>
        <p className="admin-footnote"><ShieldCheck size={14} /> Client records and event data remain intact when account access is transferred. Payment collection is handled outside this portal.</p>
      </div>
    </section>

    {createOpen && <div className="admin-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) setCreateOpen(false) }}><section className="admin-modal" role="dialog" aria-modal="true" aria-labelledby="admin-create-title"><button className="admin-modal-close" type="button" onClick={() => setCreateOpen(false)} aria-label="Close dialog"><X size={17} /></button><span className="admin-modal-icon"><Users size={18} /></span><span className="admin-eyebrow">CLIENT DIRECTORY</span><h2 id="admin-create-title">Add a client</h2><p>Create one client record. They will use this email to register their single client login.</p><form className="admin-form" onSubmit={createClientRecord}><label>Client name<input name="name" autoComplete="name" required minLength={2} maxLength={120} placeholder="e.g. Morgan Lee" /></label><label>Client email<input name="email" type="email" autoComplete="email" required maxLength={320} placeholder="morgan@company.com" /></label><label>Phone <span>(optional)</span><input name="phone" type="tel" autoComplete="tel" maxLength={40} placeholder="+1 555 0100" /></label><div className="admin-modal-actions"><button type="button" className="admin-secondary" disabled={busy} onClick={() => setCreateOpen(false)}>Cancel</button><button type="submit" className="admin-primary" disabled={busy}>{busy ? <LoaderCircle className="admin-spinner" size={15} /> : <><Plus size={15} /> Create client</>}</button></div></form></section></div>}

    {transferClient && <div className="admin-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) setTransferClient(null) }}><section className="admin-modal" role="dialog" aria-modal="true" aria-labelledby="admin-transfer-title"><button className="admin-modal-close" type="button" onClick={() => setTransferClient(null)} aria-label="Close dialog"><X size={17} /></button><span className="admin-modal-icon transfer"><ArrowRightLeft size={18} /></span><span className="admin-eyebrow">ACCOUNT HANDOFF</span><h2 id="admin-transfer-title">Transfer {transferClient.name}</h2><p>Move this client portal and its existing data to the recipient’s email. A new login is linked after the recipient signs up and verifies that address.</p><form className="admin-form" onSubmit={transferAccount}><label>Recipient account email<input name="email" type="email" autoComplete="email" required maxLength={320} defaultValue={transferClient.email} placeholder="recipient@company.com" /></label><div className="admin-transfer-warning"><ShieldCheck size={15} /><span>This immediately removes the current login’s access. The recipient gets access after verification; a login already linked to another client cannot be assigned twice.</span></div><div className="admin-modal-actions"><button type="button" className="admin-secondary" disabled={busy} onClick={() => setTransferClient(null)}>Cancel</button><button type="submit" className="admin-primary" disabled={busy}>{busy ? <LoaderCircle className="admin-spinner" size={15} /> : <><ArrowRightLeft size={15} /> Transfer access</>}</button></div></form></section></div>}
  </main>
}

function initials(value: string) {
  return value.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase() || 'HZ'
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(value))
}
