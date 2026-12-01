interface Props {
  tags: string[]
  selected: string[]
  onToggle: (tag: string) => void
}

export default function TagFilter({ tags, selected, onToggle }: Props) {
  if (tags.length === 0) return null
  return (
    <div role="group" aria-label="Nach Tags filtern" className="flex flex-wrap gap-2">
      {tags.map((tag) => {
        const active = selected.includes(tag)
        return (
          <button
            key={tag}
            type="button"
            aria-pressed={active}
            onClick={() => onToggle(tag)}
            className={`inline-flex min-h-11 items-center rounded-full border px-3 text-sm ${
              active
                ? 'border-rose-600 bg-rose-600 text-white'
                : 'border-stone-300 bg-white text-stone-700 hover:bg-stone-100'
            }`}
          >
            {tag}
          </button>
        )
      })}
    </div>
  )
}
