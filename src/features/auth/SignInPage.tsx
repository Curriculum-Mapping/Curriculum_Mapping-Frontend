import { ArrowRight, Eye, EyeOff, FileUp, LockKeyhole, Mail, ScanText, ShieldCheck } from 'lucide-react'
import { useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { useApp } from '../../context/AppContext'

export default function SignIn() {
  const { signIn, sessionError, signingOut } = useApp(); const [show, setShow] = useState(false); const [pending, setPending] = useState(false); const [error, setError] = useState('')
  const submitting = useRef(false)
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submitting.current || signingOut) return
    const data = new FormData(event.currentTarget)
    submitting.current = true
    setPending(true)
    setError('')
    try {
      await signIn(String(data.get('email')), String(data.get('password')))
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Unable to sign in.')
    } finally {
      submitting.current = false
      setPending(false)
    }
  }
  return <main className="signin-page">
    <section className="signin-hero"><div className="signin-brand"><span className="brand-mark">C</span><div><strong>Curriculum Mapping</strong><small>Academic workspace</small></div></div><div className="hero-content"><span className="eyebrow">Course learning outcomes</span><h1>Curriculum Mapping<br/>System</h1><p>A shared workspace for syllabus preparation, extraction review, and trusted academic records.</p><div className="hero-steps"><article><b>01</b><FileUp/><span><strong>Upload a syllabus</strong><small>PDF or DOCX source document</small></span></article><article><b>02</b><ScanText/><span><strong>Review extracted outcomes</strong><small>Compare directly with the source</small></span></article><article><b>03</b><ShieldCheck/><span><strong>Confirm and save</strong><small>Preserve reviewed CLO records</small></span></article></div></div></section>
    <section className="signin-form-wrap"><form className="signin-form" onSubmit={submit}><span className="eyebrow blue">CADT · Institute of Digital Technology</span><h2>Sign in</h2><p>Continue to your curriculum workspace.</p><label>Email address<div className="input-icon"><Mail/><input name="email" type="email" required autoComplete="username"/></div></label><label>Password<div className="input-icon"><LockKeyhole/><input name="password" type={show ? 'text' : 'password'} required autoComplete="current-password"/><button type="button" onClick={() => setShow(!show)} aria-label={show ? 'Hide password' : 'Show password'}>{show ? <EyeOff/> : <Eye/>}</button></div></label>{(error || sessionError) && <p className="form-error" role="alert">{error || sessionError}</p>}<button className="button primary signin-button" disabled={pending || signingOut}>{signingOut ? 'Signing out…' : pending ? 'Signing in…' : <>Sign in <ArrowRight/></>}</button></form></section>
  </main>
}
