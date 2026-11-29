import { createClient } from '@/lib/supabase/server'

export async function POST() {
  const supabase = await createClient()
  await supabase.auth.signOut({ scope: 'global' })
  return new Response(null, {
    status: 303,
    headers: { Location: '/login', 'Cache-Control': 'no-store' },
  })
}