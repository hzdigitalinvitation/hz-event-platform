import { notFound } from 'next/navigation'
import TicketPage from '@/components/ticket-page'
import { createClient } from '@/lib/supabase/server'

export const dynamic = 'force-dynamic'

type Ticket = { ticket_code: string; guest_name: string; event_title: string; event_date: string; event_time: string; venue: string }

export default async function GuestTicketPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params
  if (!/^[0-9a-f-]{36}$/i.test(code)) notFound()
  const supabase = await createClient()
  const { data, error } = await supabase.rpc('get_ticket_details', { p_ticket_code: code })
  const ticket = Array.isArray(data) ? data[0] : data
  if (error || !ticket) notFound()
  return <TicketPage ticket={ticket as Ticket} />
}
