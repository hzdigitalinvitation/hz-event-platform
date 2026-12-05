import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'

export async function requireOwner() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return null

  const { data: rpcRole, error } = await supabase.rpc('current_profile_role')
  let role: string | null = error ? null : rpcRole

  if (role !== 'owner') {
    const admin = createAdminClient()
    const { data } = await admin.from('profiles').select('role').eq('id', user.id).maybeSingle()
    role = data?.role ?? null
  }
  return role === 'owner' ? user : null
}

export function generatePassword(length = 12) {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789'
  const bytes = crypto.getRandomValues(new Uint32Array(length))
  return Array.from(bytes, (b) => chars[b % chars.length]).join('')
}