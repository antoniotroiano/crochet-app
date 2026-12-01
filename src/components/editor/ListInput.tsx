import { Plus, X } from 'lucide-react'
import { Button, IconButton } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'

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
            <Input
              aria-label={`${itemLabel} ${i + 1}`}
              value={item}
              onChange={(e) => onChange(items.map((x, j) => (j === i ? e.target.value : x)))}
            />
            <IconButton
              aria-label={`${itemLabel} ${i + 1} entfernen`}
              onClick={() => onChange(items.filter((_, j) => j !== i))}
            >
              <X size={18} aria-hidden="true" />
            </IconButton>
          </li>
        ))}
      </ul>
      <Button className="mt-2" onClick={() => onChange([...items, ''])}>
        <Plus size={18} aria-hidden="true" />
        {itemLabel} hinzufügen
      </Button>
    </fieldset>
  )
}
