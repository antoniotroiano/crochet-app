import { btnGhost, iconBtn, inputClass } from './styles'

interface Props {
  label: string
  itemLabel: string
  items: string[]
  onChange: (items: string[]) => void
}

/** Einfache Liste von Texten (z. B. Materialien) mit Hinzufügen und Entfernen. */
export default function ListInput({ label, itemLabel, items, onChange }: Props) {
  return (
    <fieldset>
      <legend className="text-sm font-medium text-stone-700 dark:text-stone-300">{label}</legend>
      <ul className="mt-1 space-y-2">
        {items.map((item, i) => (
          <li key={i} className="flex gap-2">
            <input
              aria-label={`${itemLabel} ${i + 1}`}
              value={item}
              onChange={(e) => onChange(items.map((x, j) => (j === i ? e.target.value : x)))}
              className={`${inputClass} mt-0`}
            />
            <button
              type="button"
              aria-label={`${itemLabel} ${i + 1} entfernen`}
              onClick={() => onChange(items.filter((_, j) => j !== i))}
              className={iconBtn}
            >
              ×
            </button>
          </li>
        ))}
      </ul>
      <button type="button" onClick={() => onChange([...items, ''])} className={`${btnGhost} mt-2`}>
        + {itemLabel} hinzufügen
      </button>
    </fieldset>
  )
}
