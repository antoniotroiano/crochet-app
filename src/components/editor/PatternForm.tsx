import { useEffect, useState, type FormEvent } from 'react'
import { flushSync } from 'react-dom'
import { useBlocker } from 'react-router-dom'
import { moveItem, prepareForSave, validateDraft, type DraftErrors } from '@/domain/editor'
import {
  difficultySchema,
  type Difficulty,
  type PatternDraft,
  type Section,
} from '@/domain/pattern'
import { newId } from '@/lib/ids'
import Field from './Field'
import ListInput from './ListInput'
import SectionEditor from './SectionEditor'
import { btnGhost, btnPrimary, inputClass } from './styles'
import TagInput from './TagInput'
import ErrorNotice from '@/components/ui/ErrorNotice'

const DIFFICULTY_LABEL: Record<Difficulty, string> = {
  anfaenger: 'Anfänger',
  mittel: 'Mittel',
  fortgeschritten: 'Fortgeschritten',
}

interface Props {
  /** Ausgangswert; wird nur beim ersten Anzeigen gelesen. */
  initial: PatternDraft
  existingTags: string[]
  onSubmit: (draft: PatternDraft) => Promise<void>
  onCancel: () => void
}

const orUndefined = (s: string) => (s === '' ? undefined : s)

export default function PatternForm({ initial, existingTags, onSubmit, onCancel }: Props) {
  const [draft, setDraft] = useState<PatternDraft>(initial)
  const [errors, setErrors] = useState<DraftErrors>({})
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [initialJson] = useState(() => JSON.stringify(initial))
  const dirty = JSON.stringify(draft) !== initialJson

  const blocker = useBlocker(dirty && !saving)

  // Neu laden/Tab schließen: Browser-Warnung bei ungespeicherten Änderungen.
  useEffect(() => {
    if (!dirty || saving) return
    const handler = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', handler)
    return () => window.removeEventListener('beforeunload', handler)
  }, [dirty, saving])

  const patch = (changes: Partial<PatternDraft>) => setDraft((d) => ({ ...d, ...changes }))
  const setSections = (sections: Section[]) => patch({ sections })

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    const found = validateDraft(draft)
    setErrors(found)
    if (Object.keys(found).length > 0) {
      setSaveError('Bitte korrigiere die markierten Felder.')
      return
    }
    setSaveError(null)
    // Sofort rendern, damit die Verlassen-Warnung beim anschließenden Navigieren aus ist.
    flushSync(() => setSaving(true))
    try {
      await onSubmit(prepareForSave(draft))
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Speichern fehlgeschlagen.')
      setSaving(false)
    }
  }

  return (
    <form onSubmit={(e) => void handleSubmit(e)} noValidate className="space-y-4">
      <div className="space-y-3 rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 p-4">
        <Field label="Titel" error={errors.title}>
          <input
            value={draft.title}
            aria-invalid={errors.title ? true : undefined}
            onChange={(e) => patch({ title: e.target.value })}
            className={inputClass}
          />
        </Field>
        <Field label="Beschreibung (Markdown)">
          <textarea
            rows={3}
            value={draft.description ?? ''}
            onChange={(e) => patch({ description: orUndefined(e.target.value) })}
            className={inputClass}
          />
        </Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Kategorie">
            <input
              value={draft.category ?? ''}
              onChange={(e) => patch({ category: orUndefined(e.target.value) })}
              placeholder="z. B. Amigurumi, Decke"
              className={inputClass}
            />
          </Field>
          <Field label="Schwierigkeit">
            <select
              value={draft.difficulty ?? ''}
              onChange={(e) => {
                const parsed = difficultySchema.safeParse(e.target.value)
                patch({ difficulty: parsed.success ? parsed.data : undefined })
              }}
              className={inputClass}
            >
              <option value="">–</option>
              {difficultySchema.options.map((d) => (
                <option key={d} value={d}>
                  {DIFFICULTY_LABEL[d]}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Nadelstärke">
            <input
              value={draft.hookSize ?? ''}
              onChange={(e) => patch({ hookSize: orUndefined(e.target.value) })}
              placeholder="z. B. 3,5 mm"
              className={inputClass}
            />
          </Field>
          <Field label="Garn">
            <input
              value={draft.yarn ?? ''}
              onChange={(e) => patch({ yarn: orUndefined(e.target.value) })}
              className={inputClass}
            />
          </Field>
        </div>
        <Field label="Maschenprobe">
          <input
            value={draft.gauge ?? ''}
            onChange={(e) => patch({ gauge: orUndefined(e.target.value) })}
            className={inputClass}
          />
        </Field>
        <TagInput
          tags={draft.tags}
          suggestions={existingTags}
          onChange={(tags) => patch({ tags })}
        />
        <ListInput
          label="Materialien"
          itemLabel="Material"
          items={draft.materials}
          onChange={(materials) => patch({ materials })}
        />
      </div>

      <h2 className="text-lg font-semibold">Abschnitte</h2>
      {draft.sections.length === 0 && (
        <p className="text-sm text-stone-500 dark:text-stone-400">Noch keine Abschnitte.</p>
      )}
      {draft.sections.map((s, i) => (
        <SectionEditor
          key={s.id}
          section={s}
          index={i}
          count={draft.sections.length}
          errors={errors}
          onChange={(next) => setSections(draft.sections.map((x, j) => (j === i ? next : x)))}
          onMove={(d) => setSections(moveItem(draft.sections, i, d))}
          onRemove={() => setSections(draft.sections.filter((_, j) => j !== i))}
        />
      ))}
      <button
        type="button"
        onClick={() => setSections([...draft.sections, { id: newId(), title: '', rows: [] }])}
        className={btnGhost}
      >
        + Abschnitt hinzufügen
      </button>

      <div className="rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 p-4">
        <Field label="Notizen (Markdown)">
          <textarea
            rows={4}
            value={draft.notes ?? ''}
            onChange={(e) => patch({ notes: orUndefined(e.target.value) })}
            className={inputClass}
          />
        </Field>
      </div>

      {saveError && <ErrorNotice>{saveError}</ErrorNotice>}
      <div className="flex gap-2">
        <button type="submit" disabled={saving} className={btnPrimary}>
          {saving ? 'Speichere …' : 'Speichern'}
        </button>
        <button type="button" onClick={onCancel} className={btnGhost}>
          Abbrechen
        </button>
      </div>

      {blocker.state === 'blocked' && (
        <div
          role="alertdialog"
          aria-label="Ungespeicherte Änderungen"
          className="rounded-lg bg-amber-50 dark:bg-amber-950 p-3"
        >
          <p className="text-sm text-amber-900 dark:text-amber-100">
            Es gibt ungespeicherte Änderungen. Seite wirklich verlassen?
          </p>
          <div className="mt-2 flex gap-2">
            <button type="button" onClick={() => blocker.proceed()} className={btnGhost}>
              Verwerfen und verlassen
            </button>
            <button type="button" onClick={() => blocker.reset()} className={btnPrimary}>
              Weiter bearbeiten
            </button>
          </div>
        </div>
      )}
    </form>
  )
}
