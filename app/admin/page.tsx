import { createAdminClient } from '@/lib/supabase/admin'
import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import AdminPortal from '@/components/admin-portal'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'HZ Digital Admin | HZ Events',
  description: 'Owner-only client account administration for HZ Events.',
  robots: { index: false, follow: false },
}

export default async function AdminPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: role, error: roleError } = await supabase.rpc('current_profile_role')
  if (roleError || role !== 'owner') redirect('/')

  const [{ data: profile }, { data: clients }, { data: events }, { data: registrations }] = await Promise.all([
    supabase.from('profiles').select('display_name, email').eq('id', user.id).maybeSingle(),
    supabase.from('clients').select('id, name, email, phone, company, notes, status, linked_user_id, created_by, created_at, updated_at, deactivated_at').order('created_at', { ascending: false }),
    supabase.from('events').select('id, client_id, title, event_date, status').order('event_date', { ascending: false }),
    createAdminClient().from('registrations').select('event_id'),
  ])

  return <AdminPortal
    ownerId={user.id}
    ownerName={profile?.display_name || 'HZ Digital'}
    ownerEmail={profile?.email || user.email || ''}
    initialClients={clients ?? []}
    events={events ?? []}
    registrations={registrations ?? []}
  />
}
