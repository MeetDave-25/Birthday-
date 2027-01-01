import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { Logo } from '../App'

type Mode = 'in' | 'up' | 'reset'
const TITLE: Record<Mode, string> = { in: 'Sign in', up: 'Create your account', reset: 'Reset your password' }

export function Login() {
  const [mode, setMode] = useState<Mode>('in')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ text: string; bad: boolean } | null>(null)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setMsg(null)
    const back = window.location.href.split(/[?#]/)[0]
    const auth = supabase.auth
    if (mode === 'in') {
      const { error } = await auth.signInWithPassword({ email, password })
      if (error) setMsg({ text: error.message, bad: true })
    } else if (mode === 'up') {
      const { data, error } = await auth.signUp({ email, password, options: { emailRedirectTo: back } })
      if (error) setMsg({ text: error.message, bad: true })
      else if (!data.session) setMsg({ text: 'Check your email for a confirmation link, then sign in.', bad: false })
    } else {
      const { error } = await auth.resetPasswordForEmail(email, { redirectTo: back })
      setMsg(error ? { text: error.message, bad: true } : { text: 'If that account exists, a reset link is on its way. Open it in this browser.', bad: false })
    }
    setBusy(false)
  }
  const go = (m: Mode) => { setMode(m); setMsg(null) }

  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-5 py-10">
      <Logo className="text-2xl" />
      <p className="mt-2 mb-8 text-mute">Your training, habits and streaks, one day at a time for a year.</p>
      <h1 className="mb-4 text-xl font-semibold">{TITLE[mode]}</h1>
      <form onSubmit={submit} className="space-y-4">
        <label className="block"><span className="mb-1.5 block font-medium">Email</span>
          <input className="field" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} /></label>
        {mode !== 'reset' && (
          <label className="block"><span className="mb-1.5 block font-medium">Password</span>
            <input className="field" type="password" required minLength={mode === 'up' ? 8 : undefined} autoComplete={mode === 'up' ? 'new-password' : 'current-password'} value={password} onChange={(e) => setPassword(e.target.value)} />
            {mode === 'up' && <span className="mt-1 block text-sm text-mute">At least 8 characters.</span>}</label>
        )}
        {msg && <p role="alert" className={msg.bad ? 'text-bad' : 'text-lime'}>{msg.text}</p>}
        <button className="btn-main w-full" disabled={busy}>{mode === 'reset' ? 'Send reset link' : mode === 'up' ? 'Create account' : 'Sign in'}</button>
      </form>
      <div className="mt-4 flex justify-between text-mute">
        <button className="min-h-11 hover:text-ink" onClick={() => go(mode === 'in' ? 'up' : 'in')}>{mode === 'in' ? 'Create an account' : 'Back to sign in'}</button>
        {mode === 'in' && <button className="min-h-11 hover:text-ink" onClick={() => go('reset')}>Forgot password?</button>}
      </div>
    </main>
  )
}

export function NewPassword({ onDone }: { onDone: () => void }) {
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    const { error } = await supabase.auth.updateUser({ password })
    if (error) setError(error.message)
    else onDone()
  }
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-5">
      <h1 className="mb-4 text-xl font-semibold">Choose a new password</h1>
      <form onSubmit={submit} className="space-y-4">
        <label className="block"><span className="mb-1.5 block font-medium">New password</span>
          <input className="field" type="password" required minLength={8} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} /></label>
        {error && <p role="alert" className="text-bad">{error}</p>}
        <button className="btn-main w-full">Save password</button>
      </form>
    </main>
  )
}
