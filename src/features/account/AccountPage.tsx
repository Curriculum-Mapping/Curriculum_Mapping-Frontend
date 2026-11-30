import { Building2, Check, LockKeyhole, Mail, Moon, Palette, ShieldCheck, Sun, UserRound } from 'lucide-react'
import { useState } from 'react'
import { PageHeader } from '../../components/ui'
import { useApp } from '../../context/AppContext'
import type { Theme } from '../../types/domain'
import './account.css'

export default function AccountPage() {
  const { profile, saveTheme } = useApp()
  const [status, setStatus] = useState('')
  const [saving, setSaving] = useState<Theme | null>(null)
  if (!profile) return null
  const currentProfile = profile

  const roleLabel = currentProfile.role === 'LECTURER' ? 'Lecturer' : 'Program Coordinator'
  const initials = currentProfile.displayName.split(/\s+/).map((word) => word[0]).slice(0, 2).join('')

  async function change(theme: Theme) {
    if (theme === currentProfile.theme || saving) return
    setSaving(theme)
    setStatus('Saving preference…')
    try {
      await saveTheme(theme)
      setStatus('Appearance preference saved')
    } catch {
      setStatus('Unable to save. Your previous theme was restored.')
    } finally {
      setSaving(null)
    }
  }

  return (
    <section className="account-page">
      <PageHeader
        eyebrow="Account settings"
        title="Account & preferences"
        description="Review your institutional profile and choose how the curriculum workspace appears."
      />

      <section className="account-identity panel">
        <span className="account-avatar">{initials}</span>
        <div className="account-identity__copy">
          <span>Signed in as</span>
          <h2>{profile.displayName}</h2>
          <p><Mail />{profile.email}</p>
        </div>
        <div className="account-identity__badges">
          <span><ShieldCheck />{roleLabel}</span>
          <span><Building2 />{profile.program.code}</span>
        </div>
      </section>

      <div className="account-layout">
        <section className="account-section panel">
          <header className="account-section__header">
            <span><UserRound /></span>
            <div><h2>Institutional profile</h2><p>Identity and access information</p></div>
            <em><LockKeyhole />Read-only</em>
          </header>
          <dl className="account-details">
            <Info icon={<UserRound />} label="Full name" value={profile.displayName} />
            <Info icon={<Mail />} label="Academic email" value={profile.email} />
            <Info icon={<Building2 />} label="Institution" value={`${profile.program.name}, CADT`} />
            <Info icon={<ShieldCheck />} label="Role and program" value={`${roleLabel} · ${profile.program.code}`} />
          </dl>
          <p className="account-managed-note"><ShieldCheck />These details are managed by your institution. Contact an administrator if something is incorrect.</p>
        </section>

        <section className="account-section panel">
          <header className="account-section__header">
            <span><Palette /></span>
            <div><h2>Interface appearance</h2><p>Choose a comfortable workspace theme</p></div>
            {status && <em className="preference-status" role="status">{status}</em>}
          </header>
          <div className="theme-options">
            <ThemeOption
              active={profile.theme === 'light'}
              description="Bright surfaces and crisp contrast for daytime work."
              disabled={Boolean(saving)}
              icon={<Sun />}
              label="Light theme"
              loading={saving === 'light'}
              theme="light"
              onSelect={change}
            />
            <ThemeOption
              active={profile.theme === 'dark'}
              description="Deep surfaces that reduce glare in low-light settings."
              disabled={Boolean(saving)}
              icon={<Moon />}
              label="Dark theme"
              loading={saving === 'dark'}
              theme="dark"
              onSelect={change}
            />
          </div>
        </section>
      </div>

      <footer className="account-assurance">
        <span><ShieldCheck /></span>
        <div><strong>Institutional workspace</strong><p>Your account uses role-based access for curriculum preparation and review.</p></div>
        <em>Active</em>
      </footer>
    </section>
  )
}

function Info({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return <div><dt>{icon}<span>{label}</span></dt><dd>{value}</dd></div>
}

function ThemeOption({ active, description, disabled, icon, label, loading, onSelect, theme }: {
  active: boolean
  description: string
  disabled: boolean
  icon: React.ReactNode
  label: string
  loading: boolean
  onSelect: (theme: Theme) => void
  theme: Theme
}) {
  return (
    <button type="button" className="theme-option" data-theme-option={theme} aria-pressed={active} disabled={disabled} onClick={() => onSelect(theme)}>
      <span className="theme-option__icon">{icon}</span>
      <span className="theme-option__copy"><strong>{label}</strong><small>{description}</small></span>
      <span className="theme-option__state">{loading ? 'Saving…' : active ? <><Check />Selected</> : 'Select'}</span>
      <span className="theme-option__preview" aria-hidden="true"><i /><i /><i /></span>
    </button>
  )
}
