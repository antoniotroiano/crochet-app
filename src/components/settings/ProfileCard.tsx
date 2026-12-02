import { useState, type FormEvent } from 'react'
import { Save } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import Card from '@/components/ui/Card'
import ErrorNotice from '@/components/ui/ErrorNotice'
import ConfirmDialog from '@/components/ui/ConfirmDialog'
import { Input } from '@/components/ui/Input'
import { useToast } from '@/components/ui/toast-context'
import { updateDisplayName } from '@/firebase/account'
import { hasPendingWrites } from '@/firebase/app'
import { authErrorMessage, signOut } from '@/firebase/auth'
import { clearImageDataCache } from '@/hooks/useImageData'
import { useAuth } from '@/hooks/useAuth'

/** Konto: Anzeigename ändern und abmelden. */
export default function ProfileCard() {
  const { user } = useAuth()
  const toast = useToast()
  const [name, setName] = useState(user?.displayName ?? '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [confirmSignOut, setConfirmSignOut] = useState(false)
  const unchanged = name.trim() === (user?.displayName ?? '')

  async function save(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await updateDisplayName(name)
      toast.success('Name gespeichert.')
    } catch (err) {
      setError(authErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  async function doSignOut() {
    setConfirmSignOut(false)
    try {
      await signOut()
    } catch (err) {
      setError(authErrorMessage(err))
    }
    clearImageDataCache()
  }

  /** Abmelden leert den lokalen Cache: ausstehende Änderungen gingen dabei verloren, daher erst fragen. */
  async function requestSignOut() {
    if (await hasPendingWrites()) setConfirmSignOut(true)
    else await doSignOut()
  }

  return (
    <Card as="section" aria-labelledby="account-title" className="space-y-3">
      <h2 id="account-title" className="text-lg font-semibold">
        Konto
      </h2>
      <p className="text-sm text-stone-600 dark:text-stone-400">
        {user?.email ? `Angemeldet als ${user.email}.` : 'Du bist angemeldet.'}
      </p>
      <form onSubmit={(e) => void save(e)} className="space-y-2">
        <label className="block text-sm font-medium text-stone-700 dark:text-stone-300">
          Anzeigename
          <Input
            value={name}
            autoComplete="name"
            maxLength={80}
            onChange={(e) => setName(e.target.value)}
            className="mt-1"
          />
        </label>
        {error && <ErrorNotice>{error}</ErrorNotice>}
        <Button type="submit" variant="primary" disabled={busy || unchanged || name.trim() === ''}>
          <Save size={18} aria-hidden="true" />
          Name speichern
        </Button>
      </form>
      <Button onClick={() => void requestSignOut()}>Abmelden</Button>
      <ConfirmDialog
        open={confirmSignOut}
        title="Wirklich abmelden?"
        confirmLabel="Trotzdem abmelden"
        onConfirm={() => void doSignOut()}
        onCancel={() => setConfirmSignOut(false)}
      >
        Nicht gespeicherte Änderungen gehen verloren. Sie wurden noch nicht an den Server gesendet
        (vielleicht bist du offline).
      </ConfirmDialog>
    </Card>
  )
}
