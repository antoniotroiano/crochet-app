import { useId, useState, type FormEvent } from 'react'
import { Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import Card from '@/components/ui/Card'
import ErrorNotice from '@/components/ui/ErrorNotice'
import { Input } from '@/components/ui/Input'
import { useModalDialog } from '@/components/ui/useModalDialog'
import { useToast } from '@/components/ui/toast-context'
import { deleteAccount, hasPasswordProvider } from '@/firebase/account'
import { authErrorMessage } from '@/firebase/auth'
import { useAuth } from '@/hooks/useAuth'
import { clearImageDataCache } from '@/hooks/useImageData'

/** Konto samt aller Daten löschen (DSGVO). Verlangt eine erneute Bestätigung der Identität. */
export default function DeleteAccountCard() {
  const { user } = useAuth()
  const toast = useToast()
  const [open, setOpen] = useState(false)
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const dialogRef = useModalDialog(open)
  const titleId = useId()
  const withPassword = hasPasswordProvider(user)

  function close() {
    if (busy) return
    setOpen(false)
    setPassword('')
    setError(null)
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await deleteAccount(withPassword ? password : undefined)
      clearImageDataCache()
      toast.success('Dein Konto und alle Daten wurden gelöscht.')
    } catch (err) {
      setError(err instanceof Error && !('code' in err) ? err.message : authErrorMessage(err))
      setBusy(false)
    }
  }

  return (
    <Card
      as="section"
      aria-labelledby="delete-title"
      className="space-y-3 border-red-200 dark:border-red-900"
    >
      <h2 id="delete-title" className="text-lg font-semibold">
        Konto löschen
      </h2>
      <p className="text-sm text-stone-600 dark:text-stone-400">
        Löscht dein Konto und alle Anleitungen, Fotos und den Papierkorb endgültig. Das lässt sich
        nicht rückgängig machen. Sichere vorher ein Backup.
      </p>
      <Button onClick={() => setOpen(true)}>
        <Trash2 size={18} aria-hidden="true" />
        Konto löschen …
      </Button>

      {open && (
        <dialog
          ref={dialogRef}
          aria-labelledby={titleId}
          onCancel={(e) => {
            e.preventDefault()
            close()
          }}
          onClick={(e) => {
            if (e.target === dialogRef.current) close()
          }}
          className="m-auto w-[calc(100%-2rem)] max-w-md rounded-xl border border-stone-200 bg-white p-5 text-stone-900 shadow-xl backdrop:bg-black/50 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100"
        >
          <h2 id={titleId} className="text-lg font-semibold">
            Konto endgültig löschen?
          </h2>
          <form onSubmit={(e) => void submit(e)} className="mt-3 space-y-3">
            <p className="text-sm text-stone-700 dark:text-stone-300">
              {withPassword
                ? 'Zur Sicherheit gibst du dein Passwort noch einmal ein.'
                : 'Zur Sicherheit meldest du dich noch einmal bei Google an (Pop-up).'}
            </p>
            {withPassword && (
              <label className="block text-sm font-medium text-stone-700 dark:text-stone-300">
                Passwort
                <Input
                  type="password"
                  autoComplete="current-password"
                  required
                  autoFocus
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="mt-1"
                />
              </label>
            )}
            {error && <ErrorNotice>{error}</ErrorNotice>}
            <div className="flex flex-col-reverse gap-2 sm:flex-row">
              <Button className="flex-1" disabled={busy} onClick={close}>
                Abbrechen
              </Button>
              <Button type="submit" variant="danger" className="flex-1" disabled={busy}>
                {busy ? 'Lösche …' : 'Konto endgültig löschen'}
              </Button>
            </div>
          </form>
        </dialog>
      )}
    </Card>
  )
}
