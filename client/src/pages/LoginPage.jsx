import { useState } from 'react'
import { ArrowRight, LockKeyhole, Mail, ShieldCheck, UserRound } from 'lucide-react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/useAuth'
import { getApiErrorMessage } from '../services/apiClient'

const currentYear = new Date().getFullYear()

export default function LoginPage() {
  const { login, register, user } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [email, setEmail] = useState('')
  const [name, setName] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [mode, setMode] = useState('login')
  const isRegistering = mode === 'register'

  if (user) return <Navigate to="/" replace />

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    if (isRegistering && (name.trim().length < 2 || name.trim().length > 100)) {
      setError('Name must be between 2 and 100 characters.')
      return
    }
    if (isRegistering && new TextEncoder().encode(password).length > 72) {
      setError('Password must be no more than 72 UTF-8 bytes.')
      return
    }

    setSubmitting(true)
    try {
      if (isRegistering) {
        await register({ name: name.trim(), email: email.trim(), password })
      } else {
        await login({ email: email.trim(), password })
      }
      navigate(location.state?.from?.pathname || '/', { replace: true })
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Unable to sign in. Check your credentials and try again.'))
    } finally {
      setSubmitting(false)
    }
  }

  function switchMode(nextMode) {
    setMode(nextMode)
    setError('')
    setPassword('')
  }

  return (
    <main className="login-surface">
      <section className="auth-aside">
        <div className="auth-aside__brand">
          <span className="brand-mark">S</span>
          <strong>ShipShape</strong>
        </div>
        <div className="auth-aside__content">
          <span className="eyebrow eyebrow--light">Release with confidence</span>
          <h1>Make every launch feel <em>well prepared.</em></h1>
          <p>One calm workspace for release readiness, service ownership, and incident response.</p>
        </div>
        <div className="auth-aside__footer">
          <ShieldCheck size={17} />
          <span>Secure access to your operations workspace</span>
        </div>
        <div className="auth-orbit auth-orbit--one" />
        <div className="auth-orbit auth-orbit--two" />
      </section>

      <section className="auth-panel">
        <div className="auth-panel__inner">
          <span className="eyebrow">{isRegistering ? 'Get started' : 'Welcome back'}</span>
          <h2>{isRegistering ? 'Create your account' : 'Sign in to ShipShape'}</h2>
          <p className="auth-subtitle">
            {isRegistering
              ? 'Create a member account to access your workspace.'
              : 'Use your workspace credentials to continue.'}
          </p>

          <form className="auth-form" onSubmit={handleSubmit}>
            {isRegistering && (
              <label className="field">
                <span>Name</span>
                <span className="input-wrap">
                  <UserRound size={17} />
                  <input
                    type="text"
                    name="name"
                    autoComplete="name"
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    placeholder="Your name"
                    minLength={2}
                    maxLength={100}
                    required
                  />
                </span>
              </label>
            )}
            <label className="field">
              <span>Email address</span>
              <span className="input-wrap">
                <Mail size={17} />
                <input
                  type="email"
                  name="email"
                  autoComplete="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="you@company.com"
                  maxLength={254}
                  required
                />
              </span>
            </label>
            <label className="field">
              <span>Password</span>
              <span className="input-wrap">
                <LockKeyhole size={17} />
                <input
                  type="password"
                  name="password"
                  autoComplete={isRegistering ? 'new-password' : 'current-password'}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder={isRegistering ? 'At least 8 characters' : 'Enter your password'}
                  minLength={isRegistering ? 8 : undefined}
                  required
                />
              </span>
            </label>

            {isRegistering && (
              <p className="auth-form__hint">
                New accounts receive member access. Administrator access is provisioned separately.
              </p>
            )}
            {error && <div className="form-error" role="alert">{error}</div>}

            <button type="submit" className="button button--primary button--wide" disabled={submitting}>
              {submitting
                ? (isRegistering ? 'Creating account…' : 'Signing in…')
                : (isRegistering ? 'Create account' : 'Sign in')}
              {!submitting && <ArrowRight size={17} />}
            </button>
          </form>

          <p className="auth-help">
            {isRegistering ? 'Already have an account? ' : 'Need an account? '}
            <button
              type="button"
              className="auth-mode-toggle"
              onClick={() => switchMode(isRegistering ? 'login' : 'register')}
            >
              {isRegistering ? 'Sign in' : 'Create one'}
            </button>
          </p>
          <div className="auth-panel__footnote">© {currentYear} ShipShape · Release operations</div>
        </div>
      </section>
    </main>
  )
}
