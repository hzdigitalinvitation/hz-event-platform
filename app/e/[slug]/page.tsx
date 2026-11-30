import { notFound } from 'next/navigation'
import PublicInvitation from '@/components/public-invitation'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'

export const dynamic = 'force-dynamic'

export default async function InvitationPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const supabase = await createClient()
  const { data, error } = await supabase.rpc('get_public_event', { p_slug: slug.toLowerCase() })
  const event = Array.isArray(data) ? data[0] : data
  if (error || !event) notFound()

  const { data: extra } = await createAdminClient().from('events')
    .select('celebrant_name, icon_display').eq('id', event.id).maybeSingle()

  return <PublicInvitation event={event} celebrantName={extra?.celebrant_name ?? null} iconDisplay={extra?.icon_display ?? null} />
}