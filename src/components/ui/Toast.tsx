import { X } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { ToastContext, type ToastApi, type ToastKind, type ToastOptions } from './toast-context'

interface Item extends ToastOptions {
  id: number
  kind: ToastKind
}

const KIND_CLASS: Record<ToastKind, string> = {
  info: 'bg-stone-800 text-white dark:bg-stone-100 dark:text-stone-900',
  success: 'bg-emerald-700 text-white dark:bg-emerald-300 dark:text-emerald-950',
  error: 'bg-red-700 text-white dark:bg-red-300 dark:text-red-950',
}

/** Einheitliche Meldungen (Fehler, Erfolg, Hinweise) oben im Bild; Fehler werden vorgelesen. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Item[]>([])
  const nextId = useRef(1)
  const timers = useRef(new Map<number, ReturnType<typeof setTimeout>>())

  const dismiss = useCallback((id: number) => {
    const timer = timers.current.get(id)
    if (timer) clearTimeout(timer)
    timers.current.delete(id)
    setItems((list) => list.filter((t) => t.id !== id))
  }, [])

  const show = useCallback(
    (options: ToastOptions) => {
      const id = nextId.current++
      const kind = options.kind ?? 'info'
      const duration = options.duration ?? (kind === 'error' ? 8000 : 4000)
      // Gleiche Meldung nicht stapeln.
      setItems((list) => [
        ...list.filter((t) => t.message !== options.message || t.kind !== kind).slice(-3),
        { ...options, id, kind },
      ])
      if (duration > 0)
        timers.current.set(
          id,
          setTimeout(() => dismiss(id), duration),
        )
    },
    [dismiss],
  )

  useEffect(() => {
    const active = timers.current
    return () => active.forEach((t) => clearTimeout(t))
  }, [])

  const api = useMemo<ToastApi>(
    () => ({
      show,
      info: (message) => show({ message, kind: 'info' }),
      success: (message) => show({ message, kind: 'success' }),
      error: (message) => show({ message, kind: 'error' }),
    }),
    [show],
  )

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div
        aria-label="Meldungen"
        role="region"
        className="pointer-events-none fixed inset-x-0 top-[calc(0.75rem+env(safe-area-inset-top))] standalone:top-[calc(1rem+env(safe-area-inset-top))] z-[60] flex flex-col items-center gap-2 px-3"
      >
        {items.map((t) => (
          <div
            key={t.id}
            role={t.kind === 'error' ? 'alert' : 'status'}
            className={`animate-toast pointer-events-auto flex w-full max-w-md items-center gap-2 rounded-2xl py-2 pl-4 pr-2 text-sm shadow-lg ${KIND_CLASS[t.kind]}`}
          >
            <span className="min-w-0 flex-1 break-words">{t.message}</span>
            {t.action && (
              <button
                type="button"
                onClick={() => {
                  t.action?.onClick()
                  dismiss(t.id)
                }}
                className="inline-flex min-h-11 items-center rounded-2xl px-3 font-semibold underline"
              >
                {t.action.label}
              </button>
            )}
            <button
              type="button"
              aria-label="Meldung schließen"
              onClick={() => dismiss(t.id)}
              className="inline-flex size-11 items-center justify-center rounded-2xl"
            >
              <X size={18} aria-hidden="true" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}
