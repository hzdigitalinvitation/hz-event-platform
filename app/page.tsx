import Link from 'next/link'
import { redirect } from 'next/navigation'
import AppLogo from '@/components/app-logo'
import ClientWorkspace from '@/components/client-workspace'
import { createClient } from '@/lib/supabase/server'

export const dynamic = 'force-dynamic'

export default async function Page({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab } = await searchParams
  const initialTab = tab === 'Events' || tab === 'Check-in' ? tab : undefined
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: accessRole, error: accessError } = await supabase.rpc('current_profile_role')
  if (!accessError && accessRole === 'owner') redirect('/admin')

  const { data: profileData, error: profileError } = await supabase
    .from('profiles')
    .select('id, display_name, email, role, client_id')
    .eq('id', user.id)
    .maybeSingle()

  if (profileError || !profileData) {
    return <main className="workspace-load-error"><AppLogo className="workspace-brand-mark" size={52} /><h1>We couldn’t load your account</h1><p>Your sign-in worked, but the workspace profile is not available yet. Sign out and try again, or contact the workspace owner.</p><form action="/auth/signout" method="post"><button className="workspace-outline" type="submit">Sign out</button></form></main>
  }

  if (profileData.role === 'owner') redirect('/admin')

  const profile = { ...profileData, role: profileData.role as 'owner' | 'client' }

const [clientsResult, eventsResult, creatorsResult, declinesResult] = await Promise.all([
  supabase.from('clients').select('id, name, email, phone, status, linked_user_id, created_by, created_at').order('created_at', { ascending: false }),

  supabase.from('events').select('id, client_id, created_by, title, slug, description, event_type, event_date, event_time, venue, capacity, status, created_at, accent_color, celebrant_name').order('event_date', { ascending: true }),

  profile.role === 'owner'
    ? supabase.from('profiles').select('id, display_name, email')
    : Promise.resolve({ data: [], error: null }),

  supabase.from('rsvp_declines').select('id, event_id, guest_name, guest_email, created_at').order('created_at', { ascending: false }),
])

const eventIds = (eventsResult.data ?? []).map((event) => event.id)
const guestsResult = eventIds.length
  ? await supabase.from('registrations')
      .select('id, event_id, guest_name, guest_email, guest_phone, ticket_code, registered_at, checked_in_at, party_size')
      .in('event_id', eventIds)
      .order('registered_at', { ascending: false })
  : { data: [], error: null }

  const failedWorkspaceQueries = [
    clientsResult.error && 'clients',
    eventsResult.error && 'events',
    guestsResult.error && 'guest registrations',
    creatorsResult.error && 'workspace profiles',
  ].filter(Boolean)

  if (failedWorkspaceQueries.length > 0) {
    return <main className="workspace-load-error">
      <AppLogo className="workspace-brand-mark" size={52} />
      <h1>We couldn’t load your workspace data</h1>
      <p>We couldn’t load {failedWorkspaceQueries.join(', ')}. Please retry in a moment.</p>
      <Link className="workspace-outline" href="/?tab=Events">Retry</Link>
      <form action="/auth/signout" method="post"><button className="workspace-outline" type="submit">Sign out</button></form>
    </main>
  }

  return <>
    {declinesResult.error && <div className="workspace-load-warning" role="status">RSVP decline responses are temporarily unavailable. The rest of your workspace loaded.</div>}
    <ClientWorkspace
      userId={user.id}
      profile={profile}
      clients={clientsResult.data ?? []}
      events={eventsResult.data ?? []}
      guests={guestsResult.data ?? []}
      declines={declinesResult.data ?? []}
      creators={creatorsResult.data ?? []}
      initialTab={initialTab}
    />
  </>
}
