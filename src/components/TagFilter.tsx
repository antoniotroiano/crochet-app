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
      {tags.map((tag) => {
        const active = selected.includes(tag)
        return (
          <button
            key={tag}
            type="button"
            aria-pressed={active}
            onClick={() => onToggle(tag)}
            className={`inline-flex min-h-11 shrink-0 items-center rounded-full border px-3 text-sm ${
              active
                ? 'border-rose-600 bg-rose-600 text-white'
                : 'border-stone-300 dark:border-stone-600 bg-white dark:bg-stone-900 text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800'
            }`}
          >
            {tag}
          </button>
        )
      })}
    </div>
  )
}
