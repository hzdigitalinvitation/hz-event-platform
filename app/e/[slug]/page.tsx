import PublicInvitation from '@/components/public-invitation'

export default async function InvitationPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  return <PublicInvitation slug={slug} />
}
