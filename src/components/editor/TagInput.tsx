import { useId, useState, type KeyboardEvent } from 'react'
import { normalizeTags } from '@/domain/pattern'
import { X } from 'lucide-react'
import { Input } from '@/components/ui/Input'
import { Chip } from '@/components/ui/Chip'

interface Props {
  tags: string[]
  suggestions: string[]
  onChange: (tags: string[]) => void
}

/** Chip-Eingabe: Enter oder Komma fügt hinzu, Vorschläge aus vorhandenen Tags. */
export default function TagInput({ tags, suggestions, onChange }: Props) {
  const [text, setText] = useState('')
  const listId = useId()

  function commit(raw: string) {
    const parts = raw.split(',')
    const next = normalizeTags([...tags, ...parts])
    if (next.length !== tags.length) onChange(next)
    setText('')
  }

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault() // Enter darf das Formular nicht abschicken
      commit(text)
    } else if (e.key === 'Backspace' && text === '' && tags.length > 0) {
      onChange(tags.slice(0, -1))
    }
  }

  return (
    <div>
      <label className="block text-sm font-medium text-stone-700 dark:text-stone-300">
        Tags
        <Input
          value={text}
          list={listId}
          onChange={(e) => {
            const v = e.target.value
            // Auswahl aus der Vorschlagsliste direkt übernehmen
            if (suggestions.includes(v)) commit(v)
            else setText(v)
          }}
          onKeyDown={onKeyDown}
          onBlur={() => text.trim() && commit(text)}
          placeholder="Tag eingeben, Enter drücken"
          className="mt-1"
        />
      </label>
      <datalist id={listId}>
        {suggestions
          .filter((s) => !tags.includes(s))
          .map((s) => (
            <option key={s} value={s} />
          ))}
      </datalist>
      {tags.length > 0 && (
        <ul className="mt-2 flex flex-wrap gap-2" aria-label="Gewählte Tags">
          {tags.map((t) => (
            <li key={t}>
              <Chip className="inline-flex items-center gap-1 py-1 pl-3 pr-1 text-sm">
                {t}
                <button
                  type="button"
                  aria-label={`Tag ${t} entfernen`}
                  onClick={() => onChange(tags.filter((x) => x !== t))}
                  className="-my-1.5 inline-flex size-11 items-center justify-center rounded-full hover:bg-brand-100 dark:hover:bg-brand-900"
                >
                  <X size={16} aria-hidden="true" />
                </button>
              </Chip>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
