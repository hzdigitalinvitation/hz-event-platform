import { notFound } from 'next/navigation'
import PublicInvitation from '@/components/public-invitation'
import { createClient } from '@/lib/supabase/server'

export const dynamic = 'force-dynamic'

export default async function InvitationPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const supabase = await createClient()
  const { data, error } = await supabase.rpc('get_public_event', { p_slug: slug.toLowerCase() })
  const event = Array.isArray(data) ? data[0] : data
  if (error || !event) notFound()
  return <PublicInvitation event={event} />
}
