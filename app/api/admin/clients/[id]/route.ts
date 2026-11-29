import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { generatePassword, requireOwner } from '@/lib/require-owner'

type Ctx = { params: Promise<{ id: string }> }
const BAN_FOREVER = '876000h'

export async function PATCH(request: Request, { params }: Ctx) {
  const owner = await requireOwner()
  if (!owner) return NextResponse.json({ error: 'Owner access required.' }, { status: 403 })

  const { id } = await params
  const body = await request.json().catch(() => ({}))
  const admin = createAdminClient()

  const { data: client } = await admin.from('clients').select('*').eq('id', id).maybeSingle()
  if (!client) return NextResponse.json({ error: 'Client not found.' }, { status: 404 })

  if (body.action === 'update') {
    const name = String(body.name ?? '').trim()
    const email = String(body.email ?? '').trim().toLowerCase()
    if (name.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ error: 'Enter a name and a valid email.' }, { status: 400 })
    }
    if (email !== client.email.toLowerCase() && client.linked_user_id) {
      const { error } = await admin.auth.admin.updateUserById(client.linked_user_id, { email, email_confirm: true })
      if (error) return NextResponse.json({ error: 'That email could not be used for the login.' }, { status: 400 })
      await admin.from('profiles').update({ email }).eq('id', client.linked_user_id)
    }
    const { data, error } = await admin.from('clients').update({
      name, email,
      phone: String(body.phone ?? '').trim() || null,
      company: String(body.company ?? '').trim() || null,
      notes: String(body.notes ?? '').trim() || null,
      updated_at: new Date().toISOString(),
    }).eq('id', id).select('*').single()
    if (error) return NextResponse.json({ error: error.code === '23505' ? 'Another client already uses that email.' : 'Could not save changes.' }, { status: 400 })
    if (client.linked_user_id) await admin.from('profiles').update({ display_name: name }).eq('id', client.linked_user_id)
    return NextResponse.json({ client: data })
  }

  if (body.action === 'set_password') {
    const password = String(body.password ?? '').trim() || generatePassword()
    if (password.length < 8 || password.length > 72) return NextResponse.json({ error: 'Password must be 8 to 72 characters.' }, { status: 400 })

    let userId: string | null = client.linked_user_id
    if (!userId) {
      const { data: existing } = await admin.from('profiles').select('id, role').ilike('email', client.email).maybeSingle()
      if (existing?.role === 'owner') return NextResponse.json({ error: 'The owner login cannot be used as a client login.' }, { status: 400 })
      userId = existing?.id ?? null
    }
    if (userId) {
      const { error } = await admin.auth.admin.updateUserById(userId, { password, email_confirm: true })
      if (error) return NextResponse.json({ error: 'Could not set the password.' }, { status: 500 })
    } else {
      const { data, error } = await admin.auth.admin.createUser({ email: client.email, password, email_confirm: true, user_metadata: { display_name: client.name } })
      if (error || !data.user) return NextResponse.json({ error: 'Could not create the login.' }, { status: 500 })
      userId = data.user.id
    }
    await admin.from('profiles').upsert({ id: userId, email: client.email, display_name: client.name, role: 'client', client_id: id, email_verified: true }, { onConflict: 'id' })
    const status = client.status === 'deactivated' || client.status === 'archived' ? client.status : 'active'
    const { data: updated } = await admin.from('clients').update({ linked_user_id: userId, status, updated_at: new Date().toISOString() }).eq('id', id).select('*').single()
    return NextResponse.json({ client: updated, password })
  }

  if (body.action === 'deactivate' || body.action === 'reactivate') {
    const off = body.action === 'deactivate'
    if (client.linked_user_id) {
      const { error } = await admin.auth.admin.updateUserById(client.linked_user_id, { ban_duration: off ? BAN_FOREVER : 'none' })
      if (error) return NextResponse.json({ error: 'Could not update the login.' }, { status: 500 })
    }
    const { data } = await admin.from('clients').update({
      status: off ? 'deactivated' : client.linked_user_id ? 'active' : 'invited',
      deactivated_at: off ? new Date().toISOString() : null,
      updated_at: new Date().toISOString(),
    }).eq('id', id).select('*').single()
    return NextResponse.json({ client: data })
  }

  return NextResponse.json({ error: 'Unknown action.' }, { status: 400 })
}