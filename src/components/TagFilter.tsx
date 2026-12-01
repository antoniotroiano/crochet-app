import { ToggleChip } from '@/components/ui/Chip'

interface Props {
  tags: string[]
  selected: string[]
  onToggle: (tag: string) => void
}

/** Tag-Chips: auf dem Handy eine horizontal scrollbare Zeile, ab `sm` umbrechend. */
export default function TagFilter({ tags, selected, onToggle }: Props) {
  if (tags.length === 0) return null
  return (
    <div
      role="group"
      aria-label="Nach Tags filtern"
      className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0"
    >
      {tags.map((tag) => (
        <ToggleChip key={tag} pressed={selected.includes(tag)} onClick={() => onToggle(tag)}>
          {tag}
        </ToggleChip>
      ))}
    </div>
  )
}
