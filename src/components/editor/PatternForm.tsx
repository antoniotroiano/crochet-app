import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { useBlocker } from 'react-router-dom'
import { moveItem, prepareForSave, validateDraft, type DraftErrors } from '@/domain/editor'
import {
  MAX_TITLE_LENGTH,
  difficultySchema,
  type Difficulty,
  type PatternDraft,
  type Section,
} from '@/domain/pattern'
import { newId } from '@/lib/ids'
import AbbreviationsInput from './AbbreviationsInput'
import Field from './Field'
import ListInput from './ListInput'
import SectionEditor from './SectionEditor'
import TagInput from './TagInput'
import { Plus } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import Card from '@/components/ui/Card'
import { Input, Select, Textarea } from '@/components/ui/Input'
import ConfirmDialog from '@/components/ui/ConfirmDialog'
import ErrorNotice from '@/components/ui/ErrorNotice'
import { gaugeText } from '@/domain/format'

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
  /** Steht nach den Grunddaten (Titel usw.), z. B. die Foto-Galerie beim Bearbeiten. */
  media?: ReactNode
}

const orUndefined = (s: string) => (s === '' ? undefined : s)

export default function PatternForm({ initial, existingTags, onSubmit, onCancel, media }: Props) {
  const [draft, setDraft] = useState<PatternDraft>(initial)
  const [errors, setErrors] = useState<DraftErrors>({})
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [initialJson] = useState(() => JSON.stringify(initial))
  const dirty = JSON.stringify(draft) !== initialJson

  const blocker = useBlocker(dirty && !saving)
  const formRef = useRef<HTMLFormElement>(null)

  // Neu laden/Tab schließen: Browser-Warnung bei ungespeicherten Änderungen.
  useEffect(() => {
    if (!dirty || saving) return
    const handler = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', handler)
    return () => window.removeEventListener('beforeunload', handler)
  }, [dirty, saving])

  const patch = (changes: Partial<PatternDraft>) => setDraft((d) => ({ ...d, ...changes }))
  const setSections = (sections: Section[]) => patch({ sections })

  /** Scrollt zum ersten fehlerhaften Feld (Dokumentreihenfolge) und fokussiert es. */
  function focusFirstError() {
    const field = formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')
    if (!field) return
    field.scrollIntoView?.({ block: 'center', behavior: 'smooth' })
    field.focus({ preventScroll: true })
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    const found = validateDraft(draft)
    // Fehler sofort rendern, damit `aria-invalid` gesetzt ist, bevor wir zum ersten Fehler springen.
    flushSync(() => setErrors(found))
    if (Object.keys(found).length > 0) {
      // Grenzen ohne eigenes Feld (Anzahl Tags, Materialien, Abschnitte) stehen direkt in der Meldung.
      const limit = (['tags', 'materials', 'sections'] as const).map((k) => found[k]).find(Boolean)
      setSaveError(limit ?? 'Bitte korrigiere die markierten Felder.')
      focusFirstError()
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
    <form ref={formRef} onSubmit={(e) => void handleSubmit(e)} noValidate className="space-y-4">
      <Card className="space-y-3">
        <Field label="Titel" error={errors.title}>
          <Input
            value={draft.title}
            maxLength={MAX_TITLE_LENGTH}
            aria-invalid={errors.title ? true : undefined}
            onChange={(e) => patch({ title: e.target.value })}
            className="mt-1"
          />
        </Field>
        <Field label="Beschreibung (Markdown)" error={errors.description}>
          <Textarea
            rows={3}
            aria-invalid={errors.description ? true : undefined}
            value={draft.description ?? ''}
            onChange={(e) => patch({ description: orUndefined(e.target.value) })}
            className="mt-1"
          />
        </Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Kategorie">
            <Input
              value={draft.category ?? ''}
              onChange={(e) => patch({ category: orUndefined(e.target.value) })}
              placeholder="z. B. Amigurumi, Decke"
              className="mt-1"
            />
          </Field>
          <Field label="Schwierigkeit">
            <Select
              value={draft.difficulty ?? ''}
              onChange={(e) => {
                const parsed = difficultySchema.safeParse(e.target.value)
                patch({ difficulty: parsed.success ? parsed.data : undefined })
              }}
              className="mt-1"
            >
              <option value="">–</option>
              {difficultySchema.options.map((d) => (
                <option key={d} value={d}>
                  {DIFFICULTY_LABEL[d]}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Nadelstärke">
            <Input
              value={draft.hookSize ?? ''}
              onChange={(e) => patch({ hookSize: orUndefined(e.target.value) })}
              placeholder="z. B. 3,5 mm"
              className="mt-1"
            />
          </Field>
          <Field label="Garn">
            <Input
              value={draft.yarn ?? ''}
              onChange={(e) => patch({ yarn: orUndefined(e.target.value) })}
              className="mt-1"
            />
          </Field>
        </div>
        {typeof draft.gauge === 'object' ? (
          <div className="text-sm">
            <p className="font-medium text-stone-700 dark:text-stone-300">Maschenprobe</p>
            <p className="mt-1 break-words">{gaugeText(draft.gauge)}</p>
            <p className="mt-0.5 text-xs text-stone-600 dark:text-stone-400">
              Aus dem Import; Maschenprobe, Maße, Garnmenge und Links sind nur per JSON-Import
              änderbar und bleiben beim Speichern erhalten.
            </p>
          </div>
        ) : (
          <Field label="Maschenprobe">
            <Input
              value={draft.gauge ?? ''}
              onChange={(e) => patch({ gauge: orUndefined(e.target.value) })}
              className="mt-1"
            />
          </Field>
        )}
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
        <AbbreviationsInput
          initial={initial.abbreviations}
          onChange={(abbreviations) => patch({ abbreviations })}
        />
      </Card>

      {media}

      <h2 className="text-xl">Abschnitte</h2>
      {draft.sections.length === 0 && (
        <p className="text-sm text-stone-600 dark:text-stone-400">Noch keine Abschnitte.</p>
      )}
      {draft.sections.map((s, i) => (
        <SectionEditor
          key={s.id}
          section={s}
          sizes={draft.sizes}
          index={i}
          count={draft.sections.length}
          errors={errors}
          onChange={(next) => setSections(draft.sections.map((x, j) => (j === i ? next : x)))}
          onMove={(d) => setSections(moveItem(draft.sections, i, d))}
          onRemove={() => setSections(draft.sections.filter((_, j) => j !== i))}
        />
      ))}
      <Button
        onClick={() => setSections([...draft.sections, { id: newId(), title: '', rows: [] }])}
      >
        <Plus size={18} aria-hidden="true" />
        Abschnitt hinzufügen
      </Button>

      <Card>
        <Field label="Notizen (Markdown)" error={errors.notes}>
          <Textarea
            rows={4}
            aria-invalid={errors.notes ? true : undefined}
            value={draft.notes ?? ''}
            onChange={(e) => patch({ notes: orUndefined(e.target.value) })}
            className="mt-1"
          />
        </Field>
      </Card>

      {/* Immer sichtbar, ganz unten (im Editor gibt es keine Tab-Leiste). Beim Tippen scrollt sie mit, damit sie nicht über der Tastatur klebt. */}
      <div className="sticky bottom-0 z-30 typing:static -mx-4 -mb-6 space-y-2 bg-white/95 px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] shadow-[0_-4px_18px_-8px_rgb(60_45_25/0.18)] backdrop-blur dark:border-t dark:border-stone-700 dark:bg-stone-900/95">
        {saveError && <ErrorNotice>{saveError}</ErrorNotice>}
        <div className="flex gap-2">
          <Button type="submit" variant="primary" className="flex-1 sm:flex-none" disabled={saving}>
            {saving ? 'Speichere …' : 'Speichern'}
          </Button>
          <Button className="flex-1 sm:flex-none" onClick={onCancel}>
            Abbrechen
          </Button>
        </div>
      </div>

      <ConfirmDialog
        open={blocker.state === 'blocked'}
        title="Ungespeicherte Änderungen"
        confirmLabel="Verwerfen und verlassen"
        cancelLabel="Weiter bearbeiten"
        onConfirm={() => blocker.state === 'blocked' && blocker.proceed()}
        onCancel={() => blocker.state === 'blocked' && blocker.reset()}
      >
        Es gibt ungespeicherte Änderungen. Seite wirklich verlassen?
      </ConfirmDialog>
    </form>
  )
}
