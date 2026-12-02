import { useState, type FormEvent } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import {
  authErrorMessage,
  sendPasswordReset,
  signInWithEmail,
  signInWithGoogle,
  signUpWithEmail,
} from '@/firebase/auth'
import { useAuth } from '@/hooks/useAuth'
import { Button } from '@/components/ui/Button'
import ErrorNotice from '@/components/ui/ErrorNotice'
import { Input } from '@/components/ui/Input'

type Mode = 'signin' | 'signup'

function GoogleLogo() {
  return (
    <svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true" focusable="false">
      <path
        fill="#EA4335"
        d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.6 5.9c4.4-4.1 7-10.1 7-17.6z"
      />
      <path
        fill="#FBBC05"
        d="M10.5 28.7c-.5-1.4-.8-3-.8-4.7s.3-3.2.8-4.7l-7.9-6.1C.9 16.4 0 20.1 0 24s.9 7.6 2.6 10.8l7.9-6.1z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.6-5.9c-2.1 1.4-4.9 2.3-8.3 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z"
      />
    </svg>
  )
}

export default function LoginPage() {
  const { user, loading, error: redirectError } = useAuth()
  const location = useLocation()
  const [mode, setMode] = useState<Mode>('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)

  const from = (location.state as { from?: string } | null)?.from ?? '/'
  if (!loading && user) return <Navigate to={from} replace />

  async function run(action: () => Promise<void>, successInfo?: string) {
    setBusy(true)
    setError(null)
    setInfo(null)
    try {
      await action()
      if (successInfo) setInfo(successInfo)
    } catch (e) {
      setError(authErrorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault()
    void run(() =>
      mode === 'signin'
        ? signInWithEmail(email, password)
        : signUpWithEmail(email, password, displayName),
    )
  }

  function onForgotPassword() {
    if (!email.trim()) {
      setInfo(null)
      setError('Bitte gib oben deine E-Mail-Adresse ein.')
      return
    }
    void run(
      () => sendPasswordReset(email),
      'Falls ein Konto existiert, haben wir eine E-Mail zum Zurücksetzen gesendet.',
    )
  }

  const shownError = error ?? redirectError

  return (
    <section className="mx-auto max-w-sm">
      <div className="mb-6 text-center">
        <img
          src={`${import.meta.env.BASE_URL}pwa-192x192.png`}
          alt=""
          width={72}
          height={72}
          className="mx-auto rounded-2xl shadow-sm"
        />
        <p className="mt-3 text-sm text-stone-600 dark:text-stone-400">
          Deine Häkelanleitungen an einem Ort: schreiben, importieren und Reihe für Reihe
          abarbeiten.
        </p>
      </div>
      <h1 className="text-2xl font-bold">{mode === 'signin' ? 'Anmelden' : 'Registrieren'}</h1>

      <Button block className="mt-4" disabled={busy} onClick={() => void run(signInWithGoogle)}>
        <GoogleLogo />
        Mit Google anmelden
      </Button>

      <p className="my-4 text-center text-sm text-stone-600 dark:text-stone-400">oder mit E-Mail</p>

      <form onSubmit={onSubmit} className="space-y-3">
        {mode === 'signup' && (
          <label className="block text-sm font-medium">
            Name (optional)
            <Input
              className="mt-1"
              type="text"
              autoComplete="name"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
            />
          </label>
        )}
        <label className="block text-sm font-medium">
          E-Mail
          <Input
            className="mt-1"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>
        <label className="block text-sm font-medium">
          Passwort
          <Input
            className="mt-1"
            type="password"
            autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
            required
            minLength={mode === 'signup' ? 6 : undefined}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>

        {shownError && <ErrorNotice>{shownError}</ErrorNotice>}
        {info && (
          <p
            role="status"
            className="rounded-lg bg-green-50 p-3 text-sm text-green-800 dark:bg-green-950 dark:text-green-200"
          >
            {info}
          </p>
        )}

        <Button type="submit" variant="primary" block disabled={busy}>
          {mode === 'signin' ? 'Anmelden' : 'Konto erstellen'}
        </Button>
      </form>

      <div className="mt-4 flex flex-col items-start gap-1 text-sm">
        {mode === 'signin' && (
          <button
            type="button"
            className="min-h-11 text-brand-700 dark:text-brand-300 underline"
            disabled={busy}
            onClick={onForgotPassword}
          >
            Passwort vergessen?
          </button>
        )}
        <button
          type="button"
          className="min-h-11 text-brand-700 dark:text-brand-300 underline"
          onClick={() => {
            setMode(mode === 'signin' ? 'signup' : 'signin')
            setError(null)
            setInfo(null)
          }}
        >
          {mode === 'signin' ? 'Noch kein Konto? Registrieren' : 'Schon ein Konto? Anmelden'}
        </button>
      </div>
    </section>
  )
}
