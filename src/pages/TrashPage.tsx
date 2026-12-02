import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, Trash2, Undo2 } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/Button'
import Card from '@/components/ui/Card'
import ConfirmDialog from '@/components/ui/ConfirmDialog'
import ErrorNotice from '@/components/ui/ErrorNotice'
import Loading from '@/components/ui/Loading'
import { useToast } from '@/components/ui/toast-context'
import type { Pattern } from '@/domain/pattern'
import { TRASH_DAYS, trashDaysLeft } from '@/domain/trash'
import { deletePattern, restorePattern } from '@/firebase/patternsRepo'
import { useAuth } from '@/hooks/useAuth'
import { usePatterns } from '@/hooks/usePatterns'
import { awaitIfOnline } from '@/lib/online'

type Pending = { kind: 'one'; pattern: Pattern } | { kind: 'all' } | null

/** Papierkorb: 30 Tage wiederherstellbar, danach (oder auf Wunsch) endgültig gelöscht. */
export default function TrashPage() {
  const { user } = useAuth()
  const { trashed, expired, loading, error } = usePatterns()
  const toast = useToast()
  const [pending, setPending] = useState<Pending>(null)
  const purged = useRef(new Set<string>())

  // Abgelaufene Einträge beim Öffnen endgültig entfernen (es gibt keinen Server-Job dafür).
  useEffect(() => {
    if (!user) return
    for (const p of expired) {
      if (purged.current.has(p.id)) continue
      purged.current.add(p.id)
      void deletePattern(user.uid, p.id).catch((e: unknown) =>
        console.warn('Abgelaufene Anleitung konnte nicht gelöscht werden', e),
      )
    }
  }, [expired, user])

  async function run(action: () => Promise<void>, failed: string, done?: string) {
    try {
      await awaitIfOnline(action())
      if (done) toast.success(done)
    } catch (e) {
      toast.error(e instanceof Error ? e.message : failed)
    }
  }

  function confirm() {
    if (!user || !pending) return
    const { uid } = user
    const current = pending
    setPending(null)
    if (current.kind === 'one') {
      void run(
        () => deletePattern(uid, current.pattern.id),
        'Löschen fehlgeschlagen.',
        'Endgültig gelöscht.',
      )
    } else {
      void run(
        () => Promise.all(trashed.map((p) => deletePattern(uid, p.id))).then(() => undefined),
        'Löschen fehlgeschlagen.',
        'Papierkorb geleert.',
      )
    }
  }

  return (
    <section className="space-y-4">
      <Link
        to="/settings"
        className="inline-flex min-h-11 items-center gap-1 text-sm text-brand-700 dark:text-brand-300"
      >
        <ArrowLeft size={18} aria-hidden="true" />
        Einstellungen
      </Link>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-bold">Papierkorb</h1>
        {trashed.length > 0 && (
          <Button variant="secondary" onClick={() => setPending({ kind: 'all' })}>
            <Trash2 size={18} aria-hidden="true" />
            Papierkorb leeren
          </Button>
        )}
      </div>
      <p className="text-sm text-stone-600 dark:text-stone-400">
        Gelöschte Anleitungen bleiben {TRASH_DAYS} Tage hier und lassen sich wiederherstellen.
        Danach werden sie mit ihren Fotos endgültig entfernt.
      </p>

      {error && <ErrorNotice>{error}</ErrorNotice>}
      {loading && <Loading />}
      {!loading && !error && trashed.length === 0 && (
        <Card className="text-center text-stone-600 dark:text-stone-400">
          Der Papierkorb ist leer.
        </Card>
      )}

      <ul className="space-y-3">
        {trashed.map((p) => {
          const days = trashDaysLeft(p) ?? 0
          return (
            <Card as="li" key={p.id} className="space-y-2">
              <div>
                <h2 className="break-words text-lg font-semibold">{p.title}</h2>
                <p className="text-sm text-stone-600 dark:text-stone-400">
                  Noch {days} {days === 1 ? 'Tag' : 'Tage'} bis zum endgültigen Löschen
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="primary"
                  onClick={() =>
                    user &&
                    void run(
                      () => restorePattern(user.uid, p.id),
                      'Wiederherstellen fehlgeschlagen.',
                      'Wiederhergestellt.',
                    )
                  }
                >
                  <Undo2 size={18} aria-hidden="true" />
                  Wiederherstellen
                </Button>
                <Button onClick={() => setPending({ kind: 'one', pattern: p })}>
                  <Trash2 size={18} aria-hidden="true" />
                  Endgültig löschen
                </Button>
              </div>
            </Card>
          )
        })}
      </ul>

      <ConfirmDialog
        open={pending !== null}
        title={pending?.kind === 'all' ? 'Papierkorb leeren?' : 'Endgültig löschen?'}
        confirmLabel="Endgültig löschen"
        onConfirm={confirm}
        onCancel={() => setPending(null)}
      >
        {pending?.kind === 'one'
          ? `„${pending.pattern.title}“ wird mit allen Fotos gelöscht. Das kann nicht rückgängig gemacht werden.`
          : `Alle ${trashed.length} Anleitungen im Papierkorb werden mit ihren Fotos gelöscht. Das kann nicht rückgängig gemacht werden.`}
      </ConfirmDialog>
    </section>
  )
}
