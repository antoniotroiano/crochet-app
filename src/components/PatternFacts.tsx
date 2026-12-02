import { ExternalLink, Grid3x3, Shirt } from 'lucide-react'
import type { GaugeDetails, Pattern } from '@/domain/pattern'
import { formatNumber } from '@/domain/format'
import { pickSize } from '@/domain/structure'
import Card from '@/components/ui/Card'
import { IconTile } from '@/components/ui/IconTile'
import YarnBall from '@/components/ui/YarnBall'

type Facts = Pick<Pattern, 'gauge' | 'measurements' | 'yarnAmount' | 'links' | 'sizes'>

const num = (n: number | undefined, unit = '') =>
  n === undefined ? undefined : `${formatNumber(n)}${unit ? ` ${unit}` : ''}`

/** Größenauswahl (Segmente); nur bei Anleitungen mit `sizes`. */
export function SizePicker({
  sizes,
  value,
  onChange,
}: {
  sizes: readonly string[]
  value: string | undefined
  onChange: (size: string) => void
}) {
  return (
    <Card as="div" className="flex flex-wrap items-center gap-3">
      <span id="size-picker-label" className="flex items-center gap-2 font-bold">
        <Shirt size={18} aria-hidden="true" />
        Größe
      </span>
      <div role="radiogroup" aria-labelledby="size-picker-label" className="flex flex-wrap gap-1">
        {sizes.map((s) => {
          const active = s === value
          return (
            <button
              key={s}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => onChange(s)}
              className={`min-h-11 min-w-11 rounded-2xl px-3 font-bold transition-colors ${
                active
                  ? 'bg-brand-600 text-white dark:bg-brand-500 dark:text-stone-950'
                  : 'bg-stone-100 text-stone-800 hover:bg-stone-200 dark:bg-stone-800 dark:text-stone-200 dark:hover:bg-stone-700'
              }`}
            >
              {s}
            </button>
          )
        })}
      </div>
      <p className="basis-full text-xs text-stone-600 dark:text-stone-400">
        Alle Zahlen der Anleitung gelten für die gewählte Größe.
      </p>
    </Card>
  )
}

function GaugeBox({ gauge }: { gauge: GaugeDetails }) {
  const unit = gauge.unit ?? 'cm'
  const hasArea = gauge.width !== undefined || gauge.height !== undefined
  return (
    <Card as="section" aria-labelledby="gauge-heading" className="text-sm">
      <h2 id="gauge-heading" className="flex items-center gap-3 text-lg">
        <IconTile tone="brand">
          <Grid3x3 size={20} aria-hidden="true" />
        </IconTile>
        Maschenprobe
      </h2>
      <p className="mt-3 flex flex-wrap items-baseline gap-x-2 font-display text-2xl font-bold text-brand-800 dark:text-brand-200">
        {gauge.stitches !== undefined && <span>{formatNumber(gauge.stitches)} M</span>}
        {gauge.stitches !== undefined && gauge.rows !== undefined && (
          <span aria-hidden="true">×</span>
        )}
        {gauge.rows !== undefined && <span>{formatNumber(gauge.rows)} R</span>}
      </p>
      {hasArea && (
        <p className="text-stone-700 dark:text-stone-300">
          auf {formatNumber(gauge.width ?? 10)} × {formatNumber(gauge.height ?? 10)} {unit}
        </p>
      )}
      {(gauge.stitch || gauge.hookSize) && (
        <p className="mt-1 text-stone-700 dark:text-stone-300">
          {[gauge.stitch, gauge.hookSize && `Nadel ${gauge.hookSize}`].filter(Boolean).join(' · ')}
        </p>
      )}
      {gauge.note && <p className="mt-2 text-stone-600 dark:text-stone-400">{gauge.note}</p>}
    </Card>
  )
}

function YarnAmountBox({
  amount,
  size,
}: {
  amount: NonNullable<Pattern['yarnAmount']>
  size: string | undefined
}) {
  const unit = amount.unit ?? 'g'
  const weight = num(pickSize(amount.weight, size), unit)
  const skeins = pickSize(amount.skeins, size)
  const perSkein = [num(amount.skeinWeight, unit), num(amount.skeinLength, 'm')]
    .filter(Boolean)
    .join(' / ')
  const rows: [string, string | undefined][] = [
    [
      'Knäuel',
      skeins !== undefined
        ? `${formatNumber(skeins)}${perSkein ? ` à ${perSkein}` : ''}`
        : perSkein || undefined,
    ],
    ['Farbe', amount.color],
    ['Partie', amount.dyeLot],
  ]
  return (
    <Card as="section" aria-labelledby="yarn-heading" className="text-sm">
      <h2 id="yarn-heading" className="flex items-center gap-3 text-lg">
        <IconTile tone="accent">
          <YarnBall size={20} />
        </IconTile>
        Garnmenge
      </h2>
      {weight && (
        <p className="mt-3 font-display text-2xl font-bold text-accent-800 dark:text-accent-200">
          {weight}
        </p>
      )}
      <dl className="mt-1 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5">
        {rows.map(
          ([label, value]) =>
            value && (
              <div key={label} className="contents">
                <dt className="text-stone-600 dark:text-stone-400">{label}</dt>
                <dd className="break-words">{value}</dd>
              </div>
            ),
        )}
      </dl>
      {amount.note && <p className="mt-2 text-stone-600 dark:text-stone-400">{amount.note}</p>}
    </Card>
  )
}

function MeasurementsTable({
  measurements,
  size,
}: {
  measurements: NonNullable<Pattern['measurements']>
  size: string | undefined
}) {
  const hasBody = measurements.some((m) => m.body !== undefined)
  const hasFinished = measurements.some((m) => m.finished !== undefined)
  const cell = (value: number | undefined, unit: string) =>
    value === undefined ? (
      <span aria-label="keine Angabe">–</span>
    ) : (
      `${formatNumber(value)} ${unit}`
    )
  return (
    <Card as="section" aria-labelledby="measurements-heading">
      <h2 id="measurements-heading" className="text-lg">
        Maße{size ? ` (Größe ${size})` : ''}
      </h2>
      <div className="mt-2 overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-stone-200 text-left text-xs font-bold text-stone-600 dark:border-stone-700 dark:text-stone-400">
              <th scope="col" className="py-1.5 pr-3 font-bold">
                Maß
              </th>
              {hasBody && (
                <th scope="col" className="py-1.5 pr-3 text-right font-bold">
                  Körper
                </th>
              )}
              {hasFinished && (
                <th scope="col" className="py-1.5 text-right font-bold">
                  Fertig
                </th>
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100 dark:divide-stone-800">
            {measurements.map((m, i) => {
              const unit = m.unit ?? 'cm'
              return (
                <tr key={`${m.name}-${i}`}>
                  <th scope="row" className="py-1.5 pr-3 text-left font-medium">
                    {m.name}
                  </th>
                  {hasBody && (
                    <td className="py-1.5 pr-3 text-right tabular-nums">
                      {cell(pickSize(m.body, size), unit)}
                    </td>
                  )}
                  {hasFinished && (
                    <td className="py-1.5 text-right font-semibold tabular-nums">
                      {cell(pickSize(m.finished, size), unit)}
                    </td>
                  )}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </Card>
  )
}

/** Maschenprobe, Garnmenge und Maße oben in der Anleitung. */
export function PatternFacts({ pattern, size }: { pattern: Facts; size: string | undefined }) {
  const gauge = typeof pattern.gauge === 'object' ? pattern.gauge : undefined
  const measurements = pattern.measurements ?? []
  if (!gauge && !pattern.yarnAmount && measurements.length === 0) return null
  return (
    <div className="space-y-4">
      {(gauge || pattern.yarnAmount) && (
        <div className="grid gap-4 sm:grid-cols-2">
          {gauge && <GaugeBox gauge={gauge} />}
          {pattern.yarnAmount && <YarnAmountBox amount={pattern.yarnAmount} size={size} />}
        </div>
      )}
      {measurements.length > 0 && <MeasurementsTable measurements={measurements} size={size} />}
    </div>
  )
}

/** Links (Videos, Garndaten); nur http(s), öffnen in neuem Tab. */
export function PatternLinks({ links }: { links: NonNullable<Pattern['links']> }) {
  return (
    <Card as="section" aria-labelledby="links-heading">
      <h2 id="links-heading" className="text-lg">
        Links
      </h2>
      <ul className="mt-2 space-y-1 text-sm">
        {links.map((l, i) => (
          <li key={`${l.url}-${i}`}>
            <a
              href={l.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center gap-1.5 break-all font-semibold text-brand-700 underline underline-offset-2 dark:text-brand-300"
            >
              <ExternalLink size={16} aria-hidden="true" className="shrink-0" />
              {l.title || l.url}
            </a>
          </li>
        ))}
      </ul>
    </Card>
  )
}
