import { useState, type FormEvent } from 'react'
import { KeyRound } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import Card from '@/components/ui/Card'
import ErrorNotice from '@/components/ui/ErrorNotice'
import { Input } from '@/components/ui/Input'
import { useToast } from '@/components/ui/toast-context'
import { changePassword } from '@/firebase/account'
import { authErrorMessage } from '@/firebase/auth'

export const MIN_PASSWORD_LENGTH = 10

/** Passwort ändern (nur für E-Mail-Konten, die Seite blendet die Karte sonst aus). */
export default function PasswordCard() {
  const toast = useToast()
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [repeat, setRepeat] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (next.length < MIN_PASSWORD_LENGTH) {
      setError(`Das neue Passwort braucht mindestens ${MIN_PASSWORD_LENGTH} Zeichen.`)
      return
    }
    if (next !== repeat) {
      setError('Die beiden neuen Passwörter stimmen nicht überein.')
      return
    }
    setBusy(true)
    setError(null)
    try {
      await changePassword(current, next)
      setCurrent('')
      setNext('')
      setRepeat('')
      toast.success('Passwort geändert.')
    } catch (err) {
      setError(authErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const field = 'block text-sm font-medium text-stone-700 dark:text-stone-300'
  return (
    <Card as="section" aria-labelledby="password-title">
      <h2 id="password-title" className="text-lg font-semibold">
        Passwort ändern
      </h2>
      <form onSubmit={(e) => void submit(e)} className="mt-3 space-y-3">
        <label className={field}>
          Aktuelles Passwort
          <Input
            type="password"
            autoComplete="current-password"
            required
            value={current}
            onChange={(e) => setCurrent(e.target.value)}
            className="mt-1"
          />
        </label>
        <label className={field}>
          Neues Passwort
          <Input
            type="password"
            autoComplete="new-password"
            required
            value={next}
            onChange={(e) => setNext(e.target.value)}
            className="mt-1"
          />
        </label>
        <label className={field}>
          Neues Passwort wiederholen
          <Input
            type="password"
            autoComplete="new-password"
            required
            value={repeat}
            onChange={(e) => setRepeat(e.target.value)}
            className="mt-1"
          />
        </label>
        {error && <ErrorNotice>{error}</ErrorNotice>}
        <Button type="submit" variant="primary" disabled={busy}>
          <KeyRound size={18} aria-hidden="true" />
          Passwort ändern
        </Button>
      </form>
    </Card>
  )
}
