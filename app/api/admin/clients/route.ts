import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { generatePassword, requireOwner } from '@/lib/require-owner'

export async function POST(request: Request) {
  const owner = await requireOwner()
  if (!owner) return NextResponse.json({ error: 'Owner access required.' }, { status: 403 })

  const body = await request.json().catch(() => ({}))
  const name = String(body.name ?? '').trim()
  const email = String(body.email ?? '').trim().toLowerCase()
  const phone = String(body.phone ?? '').trim() || null
  const company = String(body.company ?? '').trim() || null
  const notes = String(body.notes ?? '').trim() || null
  const password = String(body.password ?? '').trim() || generatePassword()

  if (name.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ error: 'Enter a client name and a valid email.' }, { status: 400 })
  }
  if (password.length < 8 || password.length > 72) {
    return NextResponse.json({ error: 'Password must be 8 to 72 characters.' }, { status: 400 })
  }

  const admin = createAdminClient()
  const { data: created, error: userError } = await admin.auth.admin.createUser({
    email, password, email_confirm: true, user_metadata: { display_name: name },
  })
  if (userError || !created.user) {
    const taken = /already|registered|exists/i.test(userError?.message ?? '')
    return NextResponse.json({ error: taken ? 'That email already has a login. Open the client and use "Set / reset password" instead.' : 'Could not create the login.' }, { status: taken ? 409 : 500 })
  }
  const userId = created.user.id

  const { data: client, error: clientError } = await admin.from('clients').insert({
    name, email, phone, company, notes, status: 'active', linked_user_id: userId, created_by: owner.id,
  }).select('*').single()
  if (clientError || !client) {
    await admin.auth.admin.deleteUser(userId)
    return NextResponse.json({ error: clientError?.code === '23505' ? 'A client already uses that email.' : 'Could not create the client record.' }, { status: 400 })
  }

  await admin.from('profiles').upsert(
    { id: userId, email, display_name: name, role: 'client', client_id: client.id, email_verified: true },
    { onConflict: 'id' },
  )
  return NextResponse.json({ client, password })
}