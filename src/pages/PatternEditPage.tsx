import { useMemo, useState } from 'react'
import { ArrowLeft, Undo2 } from 'lucide-react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import ImageGallery from '@/components/ImageGallery'
import { Button, ButtonLink } from '@/components/ui/Button'
import ErrorNotice from '@/components/ui/ErrorNotice'
import { useToast } from '@/components/ui/toast-context'
import Loading from '@/components/ui/Loading'
import PatternForm from '@/components/editor/PatternForm'
import { draftFromPattern } from '@/domain/editor'
import {
  createEmptyPattern,
  patternDraftSchema,
  type Pattern,
  type PatternDraft,
} from '@/domain/pattern'
import { cleanProgress } from '@/domain/progress'
import { collectTags } from '@/domain/search'
import { trashDaysLeft } from '@/domain/trash'
import { createPattern, restorePattern, updatePattern } from '@/firebase/patternsRepo'
import { useAuth } from '@/hooks/useAuth'
import { usePattern } from '@/hooks/usePattern'
import { usePatterns } from '@/hooks/usePatterns'
import { awaitIfOnline } from '@/lib/online'

export default function PatternEditPage() {
  const { id } = useParams()
  return id ? <EditExisting id={id} /> : <NewPattern />
}

function useExistingTags(): string[] {
  const { patterns } = usePatterns()
  return useMemo(() => collectTags(patterns), [patterns])
}

function NewPattern() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const existingTags = useExistingTags()
  const location = useLocation()
  const toast = useToast()
  // Vom Import übergebener Entwurf („Im Editor öffnen“), sonst leer.
  const [initial] = useState(() => {
    const state = location.state as { draft?: unknown } | null
    const parsed = patternDraftSchema.safeParse(state?.draft)
    return parsed.success ? parsed.data : createEmptyPattern()
  })

  async function save(draft: PatternDraft) {
    if (!user) throw new Error('Nicht angemeldet.')
    const { id, committed } = createPattern(user.uid, draft)
    await awaitIfOnline(committed)
    // Fotos gehen erst mit einer Anleitungs-ID: direkt in den Bearbeiten-Modus, dort ist die Galerie.
    toast.success('Gespeichert. Hier kannst du jetzt Fotos hinzufügen.')
    navigate(`/pattern/${id}/edit`, { replace: true })
  }

  return (
    <section>
      <BackLink to="/">Alle Anleitungen</BackLink>
      <h1 className="text-3xl">Neue Anleitung</h1>
      <p className="mb-4 mt-1 text-sm text-stone-600 dark:text-stone-400">
        Fotos kannst du nach dem ersten Speichern hinzufügen.
      </p>
      <PatternForm
        initial={initial}
        existingTags={existingTags}
        onSubmit={save}
        onCancel={() => navigate('/')}
      />
    </section>
  )
}

function EditExisting({ id }: { id: string }) {
  const { pattern, loading, error } = usePattern(id)
  if (loading) return <Loading />
  if (error) {
    return <ErrorNotice>{error}</ErrorNotice>
  }
  if (!pattern) {
    return (
      <section>
        <h1 className="text-3xl">Nicht gefunden</h1>
        <p className="mt-2 text-stone-600 dark:text-stone-400">
          Diese Anleitung gibt es nicht (mehr).
        </p>
        <Link
          to="/"
          className="mt-4 inline-flex min-h-11 items-center rounded-2xl bg-brand-600 px-4 text-sm font-medium text-white"
        >
          Zur Liste
        </Link>
      </section>
    )
  }
  if (pattern.deletedAt !== undefined) return <TrashedNotice pattern={pattern} />
  return <EditForm pattern={pattern} />
}

/** Anleitung im Papierkorb: kein Formular, nur Hinweis und „Wiederherstellen“ (wie in der Detailansicht). */
function TrashedNotice({ pattern }: { pattern: Pattern }) {
  const { user } = useAuth()
  const toast = useToast()
  async function restore() {
    if (!user) return
    try {
      await awaitIfOnline(restorePattern(user.uid, pattern.id))
      toast.success('Wiederhergestellt.')
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Wiederherstellen fehlgeschlagen.')
    }
  }
  return (
    <section className="space-y-3">
      <h1 className="break-words text-3xl">{pattern.title}</h1>
      <p
        role="status"
        className="rounded-2xl bg-amber-100 p-3 text-sm text-amber-900 dark:bg-amber-900 dark:text-amber-100"
      >
        Diese Anleitung liegt im Papierkorb ({trashDaysLeft(pattern)} Tage bis zum endgültigen
        Löschen). Hole sie zurück, um sie zu bearbeiten.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button variant="primary" onClick={() => void restore()}>
          <Undo2 size={18} aria-hidden="true" />
          Wiederherstellen
        </Button>
        <ButtonLink to="/trash">Zum Papierkorb</ButtonLink>
      </div>
    </section>
  )
}

function EditForm({ pattern }: { pattern: Pattern }) {
  const { user } = useAuth()
  const navigate = useNavigate()
  const existingTags = useExistingTags()
  const [initial] = useState(() => draftFromPattern(pattern))
  async function save(draft: PatternDraft) {
    if (!user) throw new Error('Nicht angemeldet.')
    // Fortschritt kann sich beim Bearbeiten ändern (anderes Gerät): den neuesten Stand verwenden.
    const progress = cleanProgress(draft, pattern.progress)
    // Titelbild wird in der Galerie sofort gespeichert: den aktuellen Stand behalten, nicht den vom Öffnen.
    const cover = { coverImageId: pattern.coverImageId, coverThumb: pattern.coverThumb }
    await awaitIfOnline(updatePattern(user.uid, pattern.id, { ...draft, ...cover, progress }))
    navigate(`/pattern/${pattern.id}`, { replace: true })
  }

  return (
    <section>
      <BackLink to={`/pattern/${pattern.id}`}>Zurück zur Anleitung</BackLink>
      <h1 className="mb-4 break-words text-3xl">Anleitung bearbeiten</h1>
      <PatternForm
        initial={initial}
        existingTags={existingTags}
        onSubmit={save}
        onCancel={() => navigate(`/pattern/${pattern.id}`)}
        media={
          <div>
            <ImageGallery patternId={pattern.id} coverImageId={pattern.coverImageId} editable />
            <p className="mt-1 text-xs text-stone-600 dark:text-stone-400">
              Änderungen an Fotos werden sofort gespeichert, nicht erst mit „Speichern“.
            </p>
          </div>
        }
      />
    </section>
  )
}

/** Zurück-Link über der Überschrift, wie auf der Detailseite. Ungespeichertes fragt das Formular ab. */
function BackLink({ to, children }: { to: string; children: string }) {
  return (
    <Link
      to={to}
      className="inline-flex min-h-11 items-center gap-1 text-sm text-brand-700 dark:text-brand-300"
    >
      <ArrowLeft size={18} aria-hidden="true" />
      {children}
    </Link>
  )
}
