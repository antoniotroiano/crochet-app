import { useState } from 'react'
import { Minus, Plus, RotateCcw } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import Card from '@/components/ui/Card'
import ConfirmDialog from '@/components/ui/ConfirmDialog'
import { useStoredState } from '@/hooks/useStoredState'
import { useWakeLock } from '@/hooks/useWakeLock'

const KEY = 'maschenwerk.counter'
const MAX = 9999

function parseCount(raw: string): number | undefined {
  const n = Number(raw)
  return Number.isInteger(n) && n >= 0 && n <= MAX ? n : undefined
}

/** Freier Zähler ohne Anleitung (Maschen, Reihen, was du willst). Der Stand bleibt auf dem Gerät. */
export default function CounterPage() {
  const [count, setCount] = useStoredState(KEY, 0, parseCount)
  const [confirmReset, setConfirmReset] = useState(false)
  useWakeLock()

  return (
    <section>
      <h1 className="text-3xl">Freier Zähler</h1>
      <p className="mt-1 text-stone-600 dark:text-stone-400">
        Zähle Maschen oder Reihen, ganz ohne Anleitung. Der Stand bleibt auf diesem Gerät
        gespeichert.
      </p>

      <Card as="section" aria-label="Zähler" className="mt-6 text-center">
        <output
          aria-label="Zählerstand"
          className="font-display block py-6 text-8xl font-bold tabular-nums text-brand-700 dark:text-brand-300"
        >
          {count}
        </output>
        <div className="flex items-center gap-3">
          <Button
            aria-label="Zähler minus eins"
            size="xl"
            className="w-24 shrink-0 px-0"
            disabled={count === 0}
            onClick={() => setCount(count - 1)}
          >
            <Minus size={32} aria-hidden="true" />
          </Button>
          <Button
            aria-label="Zähler plus eins"
            variant="primary"
            size="xl"
            className="flex-1"
            disabled={count >= MAX}
            onClick={() => setCount(count + 1)}
          >
            <Plus size={36} aria-hidden="true" />
          </Button>
        </div>
        <Button
          variant="ghost"
          className="mt-4"
          disabled={count === 0}
          onClick={() => setConfirmReset(true)}
        >
          <RotateCcw size={18} aria-hidden="true" />
          Auf null zurücksetzen
        </Button>
      </Card>

      <ConfirmDialog
        open={confirmReset}
        title="Zähler zurücksetzen?"
        confirmLabel="Zurücksetzen"
        onConfirm={() => {
          setConfirmReset(false)
          setCount(0)
        }}
        onCancel={() => setConfirmReset(false)}
      >
        Der Zähler steht bei {count} und springt auf 0.
      </ConfirmDialog>
    </section>
  )
}
