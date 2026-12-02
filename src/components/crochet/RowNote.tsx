import { useState } from 'react'
import { Pencil } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Textarea } from '@/components/ui/Input'

export const ROW_NOTE_MAX = 200

interface Props {
  note: string | undefined
  /** Wird beim Verlassen des Feldes und mit „Fertig“ aufgerufen (leer = Notiz entfernen). */
  onSave: (text: string) => void
}

/** Kurze Notiz zur aktuellen Reihe: Stift-Icon öffnet ein kleines Textfeld. */
export default function RowNote({ note, onSave }: Props) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(note ?? '')

  function open() {
    setDraft(note ?? '')
    setEditing(true)
  }
  function close() {
    onSave(draft)
    setEditing(false)
  }

  if (editing) {
    return (
      <div className="mt-3 space-y-2 text-left">
        <Textarea
          autoFocus
          rows={2}
          maxLength={ROW_NOTE_MAX}
          aria-label="Notiz zur Reihe"
          placeholder="z. B. Farbwechsel, Maschen markiert …"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={() => onSave(draft)}
        />
        <Button onClick={close}>Fertig</Button>
      </div>
    )
  }
  return (
    <div className="mt-3 flex items-start justify-center gap-2 text-sm">
      {note && (
        <p className="min-w-0 break-words rounded-2xl bg-accent-50 px-3 py-1.5 text-left text-accent-900 dark:bg-accent-950 dark:text-accent-100">
          {note}
        </p>
      )}
      <button
        type="button"
        onClick={open}
        aria-label={note ? 'Notiz zur Reihe bearbeiten' : 'Notiz zur Reihe hinzufügen'}
        className="inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-2xl px-3 font-semibold text-stone-600 hover:bg-stone-100 dark:text-stone-400 dark:hover:bg-stone-800"
      >
        <Pencil size={18} aria-hidden="true" />
        {/* Sichtbarer Text, damit die Funktion auffällt; das aria-label beginnt mit demselben Wort. */}
        Notiz
      </button>
    </div>
  )
}
