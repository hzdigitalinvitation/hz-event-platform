import { Suspense } from 'react'
import AuthPanel from '@/components/auth-panel'

export default function LoginPage() {
  return <Suspense fallback={<main className="auth-page"><div className="auth-loading">Loading sign-in…</div></main>}><AuthPanel /></Suspense>
}
