/** Einheitlicher Ladezustand. */
export default function Loading({ label = 'Lade …' }: { label?: string }) {
  return (
    <p role="status" className="flex items-center gap-2 text-stone-600 dark:text-stone-400">
      <span
        aria-hidden="true"
        className="size-4 animate-spin rounded-full border-2 border-stone-300 dark:border-stone-600 border-t-brand-600 motion-reduce:animate-none"
      />
      {label}
    </p>
  )
}
