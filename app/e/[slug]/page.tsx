import { notFound } from 'next/navigation'
import PublicInvitation from '@/components/public-invitation'
import { createAdminClient } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'
import './invitation.css'

export const dynamic = 'force-dynamic'

export default async function InvitationPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const supabase = await createClient()
  const lowered = slug.toLowerCase()
  const [eventResult, extrasResult] = await Promise.all([
    supabase.rpc('get_public_event', { p_slug: lowered }),
    supabase.rpc('get_event_invitation_extras', { p_slug: lowered }),
  ])
  const event = Array.isArray(eventResult.data) ? eventResult.data[0] : eventResult.data
  if (eventResult.error || !event) notFound()
  // If the migration has not run yet (or the event is unpublished) the invitation still renders,
  // using the theme's default accent.
  const extras = (Array.isArray(extrasResult.data) ? extrasResult.data[0] : extrasResult.data) ?? { accent_color: null, celebrant_name: null }
  const { data: displayPreference } = await createAdminClient()
    .from('events')
    .select('celebrant_name, icon_display').eq('id', event.id).maybeSingle()
const invitationExtras = {
  ...extras,
  celebrant_name: displayPreference?.celebrant_name ?? extras.celebrant_name ?? null,
  icon_display: displayPreference?.icon_display ?? 'event',
}

return <PublicInvitation
  event={event}
  celebrantName={invitationExtras.celebrant_name ?? null}
  iconDisplay={invitationExtras.icon_display ?? null}
  accentColor={invitationExtras.accent_color ?? null}
  venueAddress={invitationExtras.venue_address ?? null}
  occasionLabel={invitationExtras.occasion_label ?? null}
  themeStyle={invitationExtras.theme_style ?? null}
/>
}