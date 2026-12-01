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
import ErrorNotice from '@/components/ui/ErrorNotice'

type Mode = 'signin' | 'signup'

const input =
  'mt-1 block min-h-11 w-full rounded-lg border border-stone-300 dark:border-stone-600 bg-white dark:bg-stone-900 px-3'
const primary =
  'inline-flex min-h-11 w-full items-center justify-center rounded-lg bg-rose-600 px-4 font-medium text-white hover:bg-rose-700 disabled:opacity-60'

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
      <h1 className="text-2xl font-bold">{mode === 'signin' ? 'Anmelden' : 'Registrieren'}</h1>

      <button
        type="button"
        className="mt-4 inline-flex min-h-11 w-full items-center justify-center rounded-lg border border-stone-300 dark:border-stone-600 bg-white dark:bg-stone-900 px-4 font-medium hover:bg-stone-100 dark:hover:bg-stone-800 disabled:opacity-60"
        disabled={busy}
        onClick={() => void run(signInWithGoogle)}
      >
        Mit Google anmelden
      </button>

      <p className="my-4 text-center text-sm text-stone-500 dark:text-stone-400">oder mit E-Mail</p>

      <form onSubmit={onSubmit} className="space-y-3">
        {mode === 'signup' && (
          <label className="block text-sm font-medium">
            Name (optional)
            <input
              className={input}
              type="text"
              autoComplete="name"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
            />
          </label>
        )}
        <label className="block text-sm font-medium">
          E-Mail
          <input
            className={input}
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>
        <label className="block text-sm font-medium">
          Passwort
          <input
            className={input}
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
          <p role="status" className="rounded-lg bg-green-50 p-3 text-sm text-green-800 dark:bg-green-950 dark:text-green-200">
            {info}
          </p>
        )}

        <button type="submit" className={primary} disabled={busy}>
          {mode === 'signin' ? 'Anmelden' : 'Konto erstellen'}
        </button>
      </form>

      <div className="mt-4 flex flex-col items-start gap-1 text-sm">
        {mode === 'signin' && (
          <button
            type="button"
            className="min-h-11 text-rose-700 dark:text-rose-300 underline"
            disabled={busy}
            onClick={onForgotPassword}
          >
            Passwort vergessen?
          </button>
        )}
        <button
          type="button"
          className="min-h-11 text-rose-700 dark:text-rose-300 underline"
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
