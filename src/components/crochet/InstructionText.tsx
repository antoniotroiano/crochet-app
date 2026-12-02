import { useEffect, useMemo, useRef, useState } from 'react'
import { X } from 'lucide-react'
import { splitAbbreviations } from '@/domain/abbreviations'

interface Props {
  text: string
  abbreviations: Record<string, string> | undefined
  /** Schriftgröße (Tailwind-Klasse), kommt aus der Häkelmodus-Einstellung. */
  className?: string
}

/** Anweisung mit antippbaren Abkürzungen: Tippen zeigt die Erklärung, nochmal Tippen, Esc oder daneben Tippen schließt. */
export default function InstructionText({ text, abbreviations, className = 'text-2xl' }: Props) {
  const parts = useMemo(() => splitAbbreviations(text, abbreviations), [text, abbreviations])
  const [open, setOpen] = useState<string | null>(null)
  const root = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onPointer = (e: Event) => {
      if (!root.current?.contains(e.target as Node)) setOpen(null)
    }
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(null)
    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div ref={root} className="mt-3">
      <p className={`break-words leading-snug ${className}`}>
        {parts.map((part, i) =>
          part.abbreviation ? (
            <button
              key={i}
              type="button"
              aria-expanded={open === part.abbreviation}
              onClick={() => setOpen((o) => (o === part.abbreviation ? null : part.abbreviation!))}
              className="select-text rounded px-0.5 py-1.5 underline decoration-brand-400 decoration-dotted decoration-2 underline-offset-4"
            >
              {part.text}
            </button>
          ) : (
            <span key={i}>{part.text}</span>
          ),
        )}
      </p>
      {open && (
        <p
          role="status"
          className="animate-pop mt-2 inline-flex items-center gap-2 rounded-3xl bg-brand-50 py-1 pl-3 pr-1 text-base text-brand-900 dark:bg-brand-950 dark:text-brand-100"
        >
          <span>
            <strong>{open}</strong> = {abbreviations?.[open] || 'keine Erklärung hinterlegt'}
          </span>
          <button
            type="button"
            aria-label="Erklärung schließen"
            onClick={() => setOpen(null)}
            className="inline-flex size-11 items-center justify-center rounded-full hover:bg-brand-100 dark:hover:bg-brand-900"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </p>
      )}
    </div>
  )
}
