'use client'

import { useState, type FormEvent } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { ArrowRight, CalendarDays, LoaderCircle, LockKeyhole, Mail, UserRound } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import AppLogo from '@/components/app-logo'

type Mode = 'signin' | 'signup'

export default function AuthPanel() {
  const router = useRouter()
  const params = useSearchParams()
  const [mode, setMode] = useState<Mode>('signin')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState(params.get('error') === 'link' ? 'That sign-in link is invalid or expired. Please request another.' : '')
  const [sentConfirmation, setSentConfirmation] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setMessage('')
    setBusy(true)
    const data = new FormData(event.currentTarget)
    const email = String(data.get('email') ?? '').trim().toLowerCase()
    const password = String(data.get('password') ?? '')
    const displayName = String(data.get('name') ?? '').trim()
    const supabase = createClient()

    if (mode === 'signup') {
      const { data: result, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: process.env.NEXT_PUBLIC_DEV_SUPABASE_REDIRECT_URL ?? `${window.location.origin}/auth/callback`,
          data: { display_name: displayName },
        },
      })
      if (error) {
        setMessage(error.message.toLowerCase().includes('password') ? 'Choose a stronger password and try again.' : 'We could not create your account. Check your details or try again later.')
      } else if (!result.session) {
        setSentConfirmation(true)
      } else {
        router.replace('/')
        router.refresh()
      }
    } else {
      const { error } = await supabase.auth.signInWithPassword({ email, password })
      if (error) {
        const detail = error.message.toLowerCase()
        setMessage(detail.includes('confirm') ? 'Please confirm your email using the link we sent before signing in.' : detail.includes('rate') ? 'Too many attempts. Please wait a moment and try again.' : 'Invalid email or password.')
      } else {
        router.replace('/')
        router.refresh()
      }
    }
    setBusy(false)
  }

  if (sentConfirmation) {
    return <main className="auth-page"><section className="auth-card auth-confirmation"><Brand /><div className="auth-icon"><Mail size={22} /></div><h1>Check your inbox</h1><p>We sent a confirmation link to your email. Open it to activate your account and return to the event workspace.</p><button className="auth-text-button" onClick={() => { setSentConfirmation(false); setMode('signin') }}>Back to sign in</button></section></main>
  }

  return <main className="auth-page"><section className="auth-card"><Brand /><div className="auth-kicker">YOUR EVENTS, WELL IN HAND</div><h1>{mode === 'signin' ? 'Welcome back' : 'Create your account'}</h1><p className="auth-subtitle">{mode === 'signin' ? 'Sign in to your HZ event workspace.' : 'Use the email connected to your client invitation, or set up the workspace.'}</p>
    <div className="auth-tabs" role="tablist" aria-label="Account access"><button role="tab" aria-selected={mode === 'signin'} className={mode === 'signin' ? 'selected' : ''} onClick={() => { setMode('signin'); setMessage('') }}>Sign in</button><button role="tab" aria-selected={mode === 'signup'} className={mode === 'signup' ? 'selected' : ''} onClick={() => { setMode('signup'); setMessage('') }}>Create account</button></div>
    <form className="auth-form" onSubmit={handleSubmit}>
      {mode === 'signup' && <label>Full name<span className="auth-input"><UserRound size={16} /><input autoComplete="name" name="name" required minLength={2} maxLength={120} placeholder="Your name" /></span></label>}
      <label>Email address<span className="auth-input"><Mail size={16} /><input autoComplete="email" name="email" required type="email" maxLength={320} placeholder="you@example.com" /></span></label>
      <label>Password<span className="auth-input"><LockKeyhole size={16} /><input autoComplete={mode === 'signin' ? 'current-password' : 'new-password'} name="password" required type="password" minLength={8} maxLength={72} placeholder="At least 8 characters" /></span></label>
      {message && <p className="auth-error" role="alert">{message}</p>}
      <button className="auth-submit" disabled={busy} type="submit">{busy ? <LoaderCircle className="auth-spinner" size={17} /> : <>{mode === 'signin' ? 'Sign in to workspace' : 'Create account'} <ArrowRight size={16} /></>}</button>
    </form>
    <p className="auth-footnote">Secure access powered by Supabase Auth.</p>
  </section><div className="auth-side-note"><CalendarDays size={16} /> Plan well. Celebrate more.</div></main>
}

function Brand() {
  return <div className="auth-brand"><AppLogo className="auth-brand-mark" /><span><strong>HZ DIGITAL</strong><small>EVENT MANAGEMENT</small></span></div>
}
