import { useMemo, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import ImageGallery from '@/components/ImageGallery'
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
import { createPattern, updatePattern } from '@/firebase/patternsRepo'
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
      <h1 className="text-2xl font-bold">Neue Anleitung</h1>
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
        <h1 className="text-2xl font-bold">Nicht gefunden</h1>
        <p className="mt-2 text-stone-600 dark:text-stone-400">
          Diese Anleitung gibt es nicht (mehr).
        </p>
        <Link
          to="/"
          className="mt-4 inline-flex min-h-11 items-center rounded-lg bg-brand-600 px-4 text-sm font-medium text-white"
        >
          Zur Liste
        </Link>
      </section>
    )
  }
  return <EditForm pattern={pattern} />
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
      <h1 className="mb-4 text-2xl font-bold">Anleitung bearbeiten</h1>
      <div className="mb-4">
        <ImageGallery patternId={pattern.id} coverImageId={pattern.coverImageId} editable />
        <p className="mt-1 text-xs text-stone-600 dark:text-stone-400">
          Änderungen an Fotos werden sofort gespeichert, nicht erst mit „Speichern“.
        </p>
      </div>
      <PatternForm
        initial={initial}
        existingTags={existingTags}
        onSubmit={save}
        onCancel={() => navigate(`/pattern/${pattern.id}`)}
      />
    </section>
  )
}
