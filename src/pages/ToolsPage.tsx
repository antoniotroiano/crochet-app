import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronRight, Hash } from 'lucide-react'
import Card from '@/components/ui/Card'
import { IconTile } from '@/components/ui/IconTile'
import { Input } from '@/components/ui/Input'
import { fromGauge, HOOK_SIZES, YARN_WEIGHTS } from '@/domain/tools'

const num = (value: string) => Number(value.replace(',', '.'))

function Field({
  label,
  value,
  onChange,
}: {
  label: string
  value: string
  onChange: (value: string) => void
}) {
  return (
    <label className="block text-sm font-semibold text-stone-700 dark:text-stone-300">
      {label}
      <Input
        type="number"
        inputMode="decimal"
        min={1}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="mt-1 font-normal"
      />
    </label>
  )
}

function GaugeCalculator() {
  const [stitches, setStitches] = useState('')
  const [rows, setRows] = useState('')
  const [width, setWidth] = useState('')
  const [height, setHeight] = useState('')
  const result = fromGauge({ stitches: num(stitches), rows: num(rows) }, num(width), num(height))

  return (
    <Card as="section" aria-labelledby="gauge-title" className="space-y-3">
      <h2 id="gauge-title" className="text-xl">
        Maschenprobe-Rechner
      </h2>
      <p className="text-sm text-stone-600 dark:text-stone-400">
        Häkle ein Probestück, zähle auf 10 cm die Maschen und Reihen und sag, wie groß dein Teil
        werden soll.
      </p>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Maschen auf 10 cm" value={stitches} onChange={setStitches} />
        <Field label="Reihen auf 10 cm" value={rows} onChange={setRows} />
        <Field label="Gewünschte Breite (cm)" value={width} onChange={setWidth} />
        <Field label="Gewünschte Höhe (cm)" value={height} onChange={setHeight} />
      </div>
      <p
        role="status"
        className="min-h-12 rounded-2xl bg-brand-50 p-3 text-center font-bold text-brand-800 dark:bg-brand-950 dark:text-brand-200"
      >
        {result
          ? `${result.stitches} Maschen breit, ${result.rows} Reihen hoch`
          : 'Trage alle vier Werte ein.'}
      </p>
    </Card>
  )
}

export default function ToolsPage() {
  return (
    <section className="space-y-4">
      <header>
        <h1 className="text-3xl">Werkzeuge</h1>
        <p className="mt-1 text-stone-600 dark:text-stone-400">
          Kleine Helfer fürs Häkeln, ganz ohne Anleitung.
        </p>
      </header>

      <Link
        to="/counter"
        className="flex items-center gap-4 rounded-3xl bg-white p-4 shadow-soft transition-shadow duration-150 hover:shadow-lift dark:bg-stone-900 dark:shadow-none dark:ring-1 dark:ring-stone-800"
      >
        <IconTile tone="accent">
          <Hash size={22} aria-hidden="true" />
        </IconTile>
        <span className="min-w-0 flex-1">
          <span className="block font-extrabold">Freier Zähler</span>
          <span className="block text-sm text-stone-600 dark:text-stone-400">
            Maschen oder Reihen zählen
          </span>
        </span>
        <ChevronRight size={20} aria-hidden="true" className="text-stone-500" />
      </Link>

      <GaugeCalculator />

      {/* Am Desktop nebeneinander: sonst ziehen sich die Tabellen über die volle Breite. */}
      <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
        <Card as="section" aria-labelledby="hooks-title">
          <h2 id="hooks-title" className="text-xl">
            Nadelstärken
          </h2>
          <p className="mt-1 text-sm text-stone-600 dark:text-stone-400">
            Richtwerte: Hersteller weichen leicht ab.
          </p>
          <table className="mt-3 w-full text-left text-sm">
            <thead>
              <tr className="border-b border-stone-200 text-xs font-bold uppercase tracking-wide text-stone-600 dark:border-stone-700 dark:text-stone-400">
                <th scope="col" className="py-2 pr-3">
                  Metrisch
                </th>
                <th scope="col" className="py-2 pr-3">
                  US
                </th>
                <th scope="col" className="py-2">
                  UK
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100 dark:divide-stone-800">
              {HOOK_SIZES.map((h) => (
                <tr key={h.mm}>
                  <th scope="row" className="py-2 pr-3 font-bold">
                    {h.mm} mm
                  </th>
                  <td className="py-2 pr-3">{h.us ?? '–'}</td>
                  <td className="py-2">{h.uk ?? '–'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>

        <Card as="section" aria-labelledby="yarn-title">
          <h2 id="yarn-title" className="text-xl">
            Garnstärken
          </h2>
          <p className="mt-1 text-sm text-stone-600 dark:text-stone-400">
            Welche Nadel meistens zum Garn passt. Die Angabe auf der Banderole hat Vorrang. Die
            Namen folgen dem internationalen Standard.
          </p>
          <ul className="mt-3 divide-y divide-stone-100 dark:divide-stone-800">
            {YARN_WEIGHTS.map((y) => (
              <li key={y.name} className="flex items-baseline justify-between gap-3 py-2.5">
                <span className="min-w-0">
                  <span className="block font-bold">{y.name}</span>
                  <span className="block text-sm text-stone-600 dark:text-stone-400">
                    {y.alias}
                  </span>
                </span>
                <span className="shrink-0 text-sm tabular-nums">{y.hook}</span>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </section>
  )
}
