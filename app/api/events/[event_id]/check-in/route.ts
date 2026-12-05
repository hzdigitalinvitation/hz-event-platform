import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

export async function POST(request: Request, { params }: { params: Promise<{ event_id: string }> }) {
  const { event_id: eventId } = await params
  if (!uuidPattern.test(eventId)) return NextResponse.json({ error: 'The event ID is invalid.' }, { status: 400 })
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Sign in to check in guests.' }, { status: 401 })

  const { data: role, error: roleError } = await supabase.rpc('current_profile_role')
  if (roleError) return NextResponse.json({ error: 'We could not verify your account.' }, { status: 500 })
  if (role !== 'owner' && role !== 'client') return NextResponse.json({ error: 'You do not have permission to check in guests.' }, { status: 403 })

  let body: unknown
  try {
    body = await request.json()
  } catch (error) {
    if (error instanceof SyntaxError) return NextResponse.json({ error: 'The ticket code is invalid.' }, { status: 400 })
    throw error
  }
  if (!body || typeof body !== 'object' || !('ticketCode' in body) || typeof body.ticketCode !== 'string' || !uuidPattern.test(body.ticketCode)) {
    return NextResponse.json({ error: 'The ticket code is invalid.' }, { status: 400 })
  }

  if (role === 'owner') {
    const admin = createAdminClient()
    const { data: event, error: eventError } = await admin.from('events').select('id').eq('id', eventId).maybeSingle()
    if (eventError) return NextResponse.json({ error: 'We could not load this event.' }, { status: 500 })
    if (!event) return NextResponse.json({ error: 'Event not found.' }, { status: 404 })
  } else {
    const { data: profile, error: profileError } = await supabase.from('profiles').select('client_id').eq('id', user.id).maybeSingle()
    if (profileError) return NextResponse.json({ error: 'We could not verify your event access.' }, { status: 500 })
    if (!profile?.client_id) return NextResponse.json({ error: 'You do not have permission to check in guests.' }, { status: 403 })
    const { data: event, error: eventError } = await supabase.from('events')
      .select('id')
      .eq('id', eventId)
      .eq('client_id', profile.client_id)
      .maybeSingle()
    if (eventError) return NextResponse.json({ error: 'We could not load this event.' }, { status: 500 })
    if (!event) return NextResponse.json({ error: 'Event not found.' }, { status: 404 })
  }

  const admin = createAdminClient()
  const { data: ticket, error: ticketError } = await admin.from('registrations')
    .select('event_id')
    .eq('ticket_code', body.ticketCode)
    .maybeSingle()
  if (ticketError) return NextResponse.json({ error: 'We could not verify this ticket.' }, { status: 500 })
  if (!ticket) return NextResponse.json({ state: 'invalid' })
  if (ticket.event_id !== eventId) return NextResponse.json({ state: 'wrong_event' })

  const { data, error } = await supabase.rpc('check_in_ticket', { p_ticket_code: body.ticketCode })
  if (error) return NextResponse.json({ error: 'Check-in is unavailable. Please sign in again and try once more.' }, { status: 503 })
  const result = Array.isArray(data) ? data[0] : data
  return NextResponse.json({
    state: result?.result ?? 'invalid',
    guest_name: result?.guest_name,
    event_title: result?.event_title,
  })
}
