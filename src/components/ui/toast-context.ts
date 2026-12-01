import { createContext, useContext } from 'react'

export type ToastKind = 'info' | 'success' | 'error'

export interface ToastOptions {
  message: string
  kind?: ToastKind
  /** Anzeigedauer in ms; 0 = bleibt, bis man sie schließt. Standard: 4 s, bei Fehlern 8 s. */
  duration?: number
  action?: { label: string; onClick: () => void }
}

export interface ToastApi {
  show: (options: ToastOptions) => void
  info: (message: string) => void
  success: (message: string) => void
  error: (message: string) => void
}

export const ToastContext = createContext<ToastApi | null>(null)

export function useToast(): ToastApi {
  const api = useContext(ToastContext)
  if (!api) throw new Error('useToast braucht einen <ToastProvider>.')
  return api
}
