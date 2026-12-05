import { notFound, redirect } from 'next/navigation'
import ClientWorkspace from '@/components/client-workspace'
import { createAdminClient } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'

export const dynamic = 'force-dynamic'

const eventFields = 'id, client_id, created_by, title, slug, description, event_type, event_date, event_time, venue, capacity, status, created_at, accent_color, celebrant_name'
const guestFields = 'id, event_id, guest_name, guest_email, guest_phone, ticket_code, registered_at, checked_in_at, party_size'

export default async function EventCheckInPage({ params, searchParams }: { params: Promise<{ event_id: string }>; searchParams: Promise<{ returnTo?: string }> }) {
  const { event_id: eventId } = await params
  const { returnTo: requestedReturnTab } = await searchParams
  const returnTab = requestedReturnTab === 'Check-in' ? 'Check-in' : 'Events'
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: role, error: roleError } = await supabase.rpc('current_profile_role')
  if (roleError) throw roleError
  if (role !== 'owner' && role !== 'client') notFound()

  const { data: profileData, error: profileError } = await supabase
    .from('profiles')
    .select('id, display_name, email, role, client_id')
    .eq('id', user.id)
    .maybeSingle()
  if (profileError) throw profileError
  if (!profileData) redirect('/')

  const owner = role === 'owner'
  if (!owner && !profileData.client_id) notFound()
  const reader = owner ? createAdminClient() : supabase
  let eventQuery = reader
    .from('events')
    .select(eventFields)
    .eq('id', eventId)
  if (!owner) eventQuery = eventQuery.eq('client_id', profileData.client_id ?? '')
  const { data: event, error: eventError } = await eventQuery.maybeSingle()
  if (eventError) throw eventError
  if (!event) notFound()

  const { data: guests, error: guestsError } = await reader
    .from('registrations')
    .select(guestFields)
    .eq('event_id', eventId)
    .order('registered_at', { ascending: false })
  if (guestsError) throw guestsError

  const { data: client, error: clientError } = await reader
    .from('clients')
    .select('id, name, email, phone, status, linked_user_id, created_by, created_at')
    .eq('id', event.client_id)
    .maybeSingle()
  if (clientError) throw clientError

  return <ClientWorkspace
    userId={user.id}
    profile={{ ...profileData, role: owner ? 'owner' : 'client' }}
    clients={client ? [client] : []}
    events={[event]}
    guests={guests}
    creators={[]}
    checkInOnly
    checkInEventId={event.id}
    checkInBackHref={owner ? `/admin/clients/${event.client_id}?tab=${returnTab}` : `/?tab=${returnTab}`}
    showWelcomeTour={!owner}
  />
}
