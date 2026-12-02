import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Ellipsis } from 'lucide-react'
import { IconButton } from './Button'

export interface MenuItem {
  label: string
  icon?: ReactNode
  onSelect: () => void
  tone?: 'default' | 'danger'
}

/** „⋯“-Menü: schließt nach der Auswahl, bei Klick außerhalb und mit Esc; Pfeiltasten wandern durch die Einträge. */
export default function Menu({ label = 'Mehr', items }: { label?: string; items: MenuItem[] }) {
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    const onPointer = (e: Event) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false)
        trigger.current?.focus()
      }
    }
    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  function move(e: React.KeyboardEvent, delta: number) {
    const entries = Array.from(
      root.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [],
    )
    if (entries.length === 0) return
    e.preventDefault()
    const i = entries.indexOf(document.activeElement as HTMLElement)
    entries[(i + delta + entries.length) % entries.length].focus()
  }

  return (
    <div ref={root} className="relative">
      <IconButton
        ref={trigger}
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') {
            setOpen(true)
            requestAnimationFrame(() => move(e, 1))
          }
        }}
      >
        <Ellipsis size={20} aria-hidden="true" />
      </IconButton>
      {open && (
        <div
          role="menu"
          aria-label={label}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') move(e, 1)
            else if (e.key === 'ArrowUp') move(e, -1)
          }}
          className="animate-pop absolute right-0 z-20 mt-1 min-w-52 overflow-hidden rounded-2xl border border-stone-200 bg-white py-1 shadow-lg dark:border-stone-700 dark:bg-stone-900"
        >
          {items.map((item) => (
            <button
              key={item.label}
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false)
                item.onSelect()
              }}
              className={`flex min-h-11 w-full items-center gap-3 px-4 text-left text-sm hover:bg-stone-100 dark:hover:bg-stone-800 ${
                item.tone === 'danger'
                  ? 'text-red-700 dark:text-red-300'
                  : 'text-stone-700 dark:text-stone-300'
              }`}
            >
              {item.icon}
              {item.label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
