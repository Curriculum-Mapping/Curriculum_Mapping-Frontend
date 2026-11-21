import { Info, LogIn } from 'lucide-react'
import { useState } from 'react'
import type { FormEvent } from 'react'
import { ApiError, request } from '../features/auth/api'
import type { Profile } from '../features/auth/api'

export default function SignIn({ onSignedIn }: { onSignedIn: (profile: Profile) => void }) {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending) return
    const form = new FormData(event.currentTarget)
    setPending(true)
    setError('')
    try {
      const profile = await request<Profile>('/auth/sign-in', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: form.get('email'), password: form.get('password') }),
      })
      onSignedIn(profile)
    } catch (failure) {
      setError(failure instanceof ApiError ? failure.message : 'Unable to reach the sign-in service. Try again.')
    } finally {
      setPending(false)
    }
  }

  return (
    <main className="sign-in">
      <section className="sign-in-card" aria-labelledby="sign-in-heading">
        <header>
          <div className="brand-mark sign-in-mark" aria-hidden="true">C</div>
          <h1 id="sign-in-heading">Sign In to CADT System</h1>
          <p>Shared workspace for Lecturers &amp; Program Coordinators</p>
        </header>
        <form onSubmit={signIn}>
          <div>
            <label htmlFor="email">Academic Email</label>
            <input id="email" name="email" type="email" autoComplete="username" maxLength={254} required />
          </div>
          <div>
            <div className="password-label">
              <label htmlFor="password">Password</label>
              <span>Pre-assigned by admin</span>
            </div>
            <input id="password" name="password" type="password" autoComplete="current-password" maxLength={1024} required />
          </div>
          <p className="sign-in-note"><Info size={14} aria-hidden="true" /> Phase 1 accounts are provisioned centrally.</p>
          {error && <p className="sign-in-error" role="alert">{error}</p>}
          <button className="primary-button" type="submit" disabled={pending}>
            <LogIn size={16} aria-hidden="true" />
            {pending ? 'Signing in…' : 'Sign In to Shared Workspace'}
          </button>
        </form>
      </section>
    </main>
  )
}
