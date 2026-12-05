import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { createAdminClient } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'
import AppLogo from '@/components/app-logo'
import { DoorOpen, MessageSquareText, ShieldCheck, Users } from 'lucide-react'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Support inbox | HZ Events',
  robots: { index: false, follow: false },
}

export default async function SupportInboxPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: role, error: roleError } = await supabase.rpc('current_profile_role')
  if (roleError) throw roleError
  if (role !== 'owner') redirect('/')

  const admin = createAdminClient()
  const [{ data: profile, error: profileError }, { data: requests, error: requestsError }] = await Promise.all([
    supabase.from('profiles').select('display_name, email').eq('id', user.id).maybeSingle(),
    admin.from('support_requests').select('id, email, display_name, message, status, accepted_at, created_at').order('created_at', { ascending: false }).limit(100),
  ])
  if (profileError) throw profileError
  if (requestsError) throw requestsError
  const supportRequests = requests ?? []

  const ownerName = profile?.display_name || 'HZ Digital'
  const ownerEmail = profile?.email || user.email || ''

  return <main className="admin-shell">
    <aside className="admin-rail">
      <a className="admin-brand" href="/admin" aria-label="HZ Digital owner administration">
        <AppLogo className="admin-brand-mark" />
        <span><strong>HZ DIGITAL</strong><small>OWNER CONSOLE</small></span>
      </a>
      <div className="admin-rail-label">MANAGEMENT</div>
      <a className="admin-nav-link" href="/admin" aria-label="Client accounts"><Users size={17} /><span>Client accounts</span></a>
      <div className="admin-nav-item active" aria-label="Support inbox" aria-current="page"><MessageSquareText size={17} /><span>Support inbox</span></div>
      <div className="admin-rail-bottom">
        <div className="admin-security-note"><ShieldCheck size={16} /><strong>Owner access</strong><p>Support details are visible only in this owner console.</p></div>
        <div className="admin-account"><span className="admin-avatar">{ownerName.slice(0, 1).toUpperCase()}</span><span className="admin-account-copy"><strong>{ownerName}</strong><small>{ownerEmail}</small></span><form action="/auth/signout" method="post"><button type="submit" aria-label="Sign out" title="Sign out"><DoorOpen size={17} /></button></form></div>
      </div>
    </aside>
    <section className="admin-main">
      <header className="admin-topbar"><div><span className="admin-eyebrow">HZ EVENTS / OWNER ADMINISTRATION</span><h1>Support inbox</h1></div><span className="admin-owner-badge"><ShieldCheck size={14} /> OWNER</span></header>
      <div className="admin-content support-inbox-content">
        <div className="support-inbox-intro">
          <div><p>PRIVATE SUPPORT</p><h2>Requests from your users</h2><span>Telegram alerts include only a reference. User email and message stay in this owner-only inbox.</span></div>
          <strong>{supportRequests.length.toLocaleString()} recent</strong>
        </div>
        {supportRequests.length ? <div className="support-inbox-list">
          {supportRequests.map((request) => <article className="admin-card support-request-card" key={request.id}>
            <header>
              <div><h3>{request.display_name || 'Workspace user'}</h3><a href={`mailto:${encodeURIComponent(request.email)}?subject=${encodeURIComponent('HZ Events support request')}`}>{request.email}</a></div>
              <div className="support-request-meta">
                <span className={`support-request-status ${request.status}`}>{request.status === 'accepted' ? 'Accepted' : 'Waiting for you'}</span>
                <time dateTime={request.created_at}>{new Date(request.created_at).toLocaleString()}</time>
              </div>
            </header>
            <p>{request.message}</p>
            <small>Reference: {request.id}</small>
            {request.accepted_at && <small> · Accepted {new Date(request.accepted_at).toLocaleString()}</small>}
          </article>)}
        </div> : <div className="admin-card support-inbox-empty"><MessageSquareText size={22} /><strong>No support requests yet</strong><span>New requests will appear here after users confirm a handoff in the support chat.</span></div>}
      </div>
    </section>
  </main>
}
