import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { generatePassword, requireOwner } from '@/lib/require-owner'

// Owner creates a client. If that email already signed up on its own, the existing login is linked
// (so the person keeps the password they chose) instead of failing with "already exists".
export async function POST(request: Request) {
  const owner = await requireOwner()
  if (!owner) return NextResponse.json({ error: 'Owner access required.' }, { status: 403 })

  const body = await request.json().catch(() => ({}))
  const name = String(body.name ?? '').trim()
  const email = String(body.email ?? '').trim().toLowerCase()
  const phone = String(body.phone ?? '').trim() || null
  const company = String(body.company ?? '').trim() || null
  const notes = String(body.notes ?? '').trim() || null
  const passwordGiven = String(body.password ?? '').trim().length > 0
  const password = String(body.password ?? '').trim() || generatePassword()

  if (name.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ error: 'Enter a client name and a valid email.' }, { status: 400 })
  }
  if (passwordGiven && (password.length < 8 || password.length > 72)) {
    return NextResponse.json({ error: 'Password must be 8 to 72 characters.' }, { status: 400 })
  }

  const admin = createAdminClient()
  const likeEmail = email.replace(/[\\%_]/g, '\\$&')
  const { data: profileRow } = await admin.from('profiles').select('id, role, client_id').ilike('email', likeEmail).maybeSingle()
  let existing: { id: string; role: string | null; client_id: string | null } | null = profileRow
  if (!existing) {
    // a login can exist without a profile row, so also look in the auth user list
    const { data: list } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 })
    const hit = list?.users.find((u) => u.email?.toLowerCase() === email)
    if (hit) existing = { id: hit.id, role: 'client', client_id: null }
  }

  let userId: string
  let createdNewLogin = false
  let shownPassword: string | null = password

  if (existing) {
    if (existing.role === 'owner') return NextResponse.json({ error: 'The owner login cannot be used as a client login.' }, { status: 400 })
    if (existing.client_id) return NextResponse.json({ error: 'That login already belongs to another client.' }, { status: 409 })
    userId = existing.id
    const changes: { email_confirm: boolean; password?: string } = { email_confirm: true }
    if (passwordGiven) changes.password = password
    else shownPassword = null // keep the password they chose when they signed up
    const { error: updateError } = await admin.auth.admin.updateUserById(userId, changes)
    if (updateError) return NextResponse.json({ error: 'Could not link that login.' }, { status: 500 })
  } else {
    const { data: created, error: userError } = await admin.auth.admin.createUser({
      email, password, email_confirm: true, user_metadata: { display_name: name },
    })
    if (userError || !created.user) {
      const taken = /already|registered|exists/i.test(userError?.message ?? '')
      return NextResponse.json({ error: taken ? 'That email already has a login that could not be matched. Ask the person to sign in once, then try again.' : 'Could not create the login.' }, { status: taken ? 409 : 500 })
    }
    userId = created.user.id
    createdNewLogin = true
  }

  const { data: client, error: clientError } = await admin.from('clients').insert({
    name, email, phone, company, notes, status: 'active', linked_user_id: userId, created_by: owner.id,
  }).select('*').single()
  if (clientError || !client) {
    if (createdNewLogin) await admin.auth.admin.deleteUser(userId) // roll back so nothing is half-created
    return NextResponse.json({ error: clientError?.code === '23505' ? 'A client already uses that email.' : 'Could not create the client record.' }, { status: 400 })
  }

  await admin.from('profiles').upsert(
    { id: userId, email, display_name: name, role: 'client', client_id: client.id, email_verified: true },
    { onConflict: 'id' },
  )
  // Tell people who signed up themselves that their account is now active (best effort, never blocks activation).
  let emailed = false
  if (!createdNewLogin) {
    try {
      const { error: mailError } = await admin.auth.signInWithOtp({ email, options: { shouldCreateUser: false } })
      emailed = !mailError
    } catch { emailed = false }
  }
  return NextResponse.json({ client, password: shownPassword, linkedExisting: !createdNewLogin, emailed })
}
