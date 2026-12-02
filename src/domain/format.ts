import type { GaugeDetails, Sized } from './pattern'
import { isPerSize } from './structure'

/** Zahl mit deutschem Komma, ohne unnötige Nachkommastellen. */
export function formatNumber(n: number): string {
  return n.toLocaleString('de-DE', { maximumFractionDigits: 2 })
}

/** Wert oder Werte pro Größe als Text, z. B. `54/60/66` (in der Reihenfolge von `sizes`). */
export function formatSized<T extends string | number>(
  value: Sized<T> | undefined,
  sizes: readonly string[] | undefined,
): string {
  if (value === undefined) return ''
  const one = (v: T): string => (typeof v === 'number' ? formatNumber(v) : String(v))
  if (!isPerSize(value)) return one(value)
  const order = sizes && sizes.length > 0 ? sizes : Object.keys(value)
  return order
    .filter((s) => s in value)
    .map((s) => one(value[s]))
    .join('/')
}

/** Maschenprobe als eine Zeile, z. B. „10 M × 9 R = 10 × 10 cm, Camel Stitch, Nadel 8 mm“. */
export function gaugeText(gauge: string | GaugeDetails | undefined): string {
  if (gauge === undefined) return ''
  if (typeof gauge === 'string') return gauge
  const unit = gauge.unit ?? 'cm'
  const counts = [
    gauge.stitches !== undefined ? `${formatNumber(gauge.stitches)} M` : '',
    gauge.rows !== undefined ? `${formatNumber(gauge.rows)} R` : '',
  ]
    .filter(Boolean)
    .join(' × ')
  const area =
    gauge.width !== undefined || gauge.height !== undefined
      ? `${formatNumber(gauge.width ?? 10)} × ${formatNumber(gauge.height ?? 10)} ${unit}`
      : ''
  const head = [counts, area].filter(Boolean).join(' = ')
  return [head, gauge.stitch, gauge.hookSize && `Nadel ${gauge.hookSize}`, gauge.note]
    .filter(Boolean)
    .join(', ')
}
