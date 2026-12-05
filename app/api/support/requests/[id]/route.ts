import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!uuidPattern.test(id)) return NextResponse.json({ error: 'Invalid request ID.' }, { status: 400 })

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Sign in to check request status.' }, { status: 401 })

  const { data: supportRequest, error } = await createAdminClient()
    .from('support_requests')
    .select('status, accepted_at')
    .eq('id', id)
    .eq('user_id', user.id)
    .maybeSingle()
  if (error) return NextResponse.json({ error: 'Could not load request status.' }, { status: 500 })
  if (!supportRequest) return NextResponse.json({ error: 'Support request not found.' }, { status: 404 })

  return NextResponse.json(
    { status: supportRequest.status, acceptedAt: supportRequest.accepted_at },
    { headers: { 'Cache-Control': 'no-store' } },
  )
}
