import { notFound, redirect } from 'next/navigation'
import Link from 'next/link'
import ClientWorkspace from '@/components/client-workspace'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'

export const dynamic = 'force-dynamic'

export default async function ViewClientWorkspace({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ tab?: string }> }) {
  const { id } = await params
  const { tab } = await searchParams
  const initialTab = tab === 'Events' || tab === 'Check-in' ? tab : undefined
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')
  const { data: role, error: roleError } = await supabase.rpc('current_profile_role')
  if (roleError) throw roleError
  if (role !== 'owner') redirect('/')

  // Owner is confirmed above, so read with the server key to bypass row-level rules
  const admin = createAdminClient()

  const { data: client, error: clientError } = await admin.from('clients')
    .select('id, name, email, phone, status, linked_user_id, created_by, created_at').eq('id', id).maybeSingle()
  if (clientError) throw clientError
  if (!client) notFound()

  const { data: events, error: eventsError } = await admin.from('events')
    .select('id, client_id, created_by, title, slug, description, event_type, event_date, event_time, venue, capacity, status, created_at, accent_color, celebrant_name')
    .eq('client_id', id).order('event_date', { ascending: true })
  if (eventsError) throw eventsError
  const eventIds = (events ?? []).map((e) => e.id)
  const guestsResult = eventIds.length
    ? await admin.from('registrations')
        .select('id, event_id, guest_name, guest_email, guest_phone, ticket_code, registered_at, checked_in_at, party_size')
        .in('event_id', eventIds).order('registered_at', { ascending: false })
    : { data: [] }
  if ('error' in guestsResult && guestsResult.error) throw guestsResult.error
  const guests = guestsResult.data ?? []
  const declinesResult = eventIds.length
    ? await admin.from('rsvp_declines')
        .select('id, event_id, guest_name, guest_email, created_at')
        .in('event_id', eventIds).order('created_at', { ascending: false })
    : { data: [] }
  if ('error' in declinesResult && declinesResult.error) throw declinesResult.error
  const declines = declinesResult.data ?? []

  return <div style={{ '--ws-h': 'calc(100dvh - 38px)' } as React.CSSProperties}>
    <div style={{ height: 38, boxSizing: 'border-box', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, padding: '0 18px', background: '#243c65', color: '#fff', fontSize: 12 }}>
      <span>Owner view: you are looking at <strong>{client.name}</strong>’s workspace ({client.status}).</span>
      <Link href="/admin" style={{ color: '#fff', textDecoration: 'underline', fontWeight: 600 }}>← Back to owner console</Link>
    </div>
    <ClientWorkspace
      userId={user.id}
      profile={{ id: client.linked_user_id ?? user.id, display_name: client.name, email: client.email, role: 'client', client_id: client.id }}
      clients={[client]}
      events={events ?? []}
      guests={guests}
      declines={declines}
      creators={[]}
      initialTab={initialTab}
      showWelcomeTour={false}
    />
  </div>
}