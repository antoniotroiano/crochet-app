/** Häkelnadel-Größen: metrisch (mm), US-Größe und die ältere britische Nummer. Richtwerte. */
export interface HookSize {
  mm: string
  us?: string
  uk?: string
}

export const HOOK_SIZES: HookSize[] = [
  { mm: '2,0', uk: '14' },
  { mm: '2,25', us: 'B-1' },
  { mm: '2,5', uk: '12' },
  { mm: '2,75', us: 'C-2' },
  { mm: '3,0', uk: '11' },
  { mm: '3,25', us: 'D-3' },
  { mm: '3,5', us: 'E-4', uk: '9' },
  { mm: '3,75', us: 'F-5' },
  { mm: '4,0', us: 'G-6', uk: '8' },
  { mm: '4,5', us: '7', uk: '7' },
  { mm: '5,0', us: 'H-8', uk: '6' },
  { mm: '5,5', us: 'I-9', uk: '5' },
  { mm: '6,0', us: 'J-10', uk: '4' },
  { mm: '6,5', us: 'K-10½', uk: '3' },
  { mm: '7,0', uk: '2' },
  { mm: '8,0', us: 'L-11', uk: '0' },
  { mm: '9,0', us: 'M/N-13', uk: '00' },
  { mm: '10,0', us: 'N/P-15', uk: '000' },
]

/** Garnstärken nach dem internationalen Standard (Craft Yarn Council) mit passender Nadel. */
export interface YarnWeight {
  name: string
  alias: string
  hook: string
}

export const YARN_WEIGHTS: YarnWeight[] = [
  { name: 'Spitzengarn', alias: 'Lace', hook: '1,5 bis 2,25 mm' },
  { name: 'Sehr dünn', alias: 'Sockengarn, Fingering', hook: '2,25 bis 3,5 mm' },
  { name: 'Dünn', alias: 'Sport', hook: '3,5 bis 4,5 mm' },
  { name: 'Leicht', alias: 'DK', hook: '4,5 bis 5,5 mm' },
  { name: 'Mittel', alias: 'Worsted, Aran', hook: '5,5 bis 6,5 mm' },
  { name: 'Dick', alias: 'Bulky, Chunky', hook: '6,5 bis 9 mm' },
  { name: 'Sehr dick', alias: 'Super Bulky', hook: '9 bis 15 mm' },
  { name: 'Riesig', alias: 'Jumbo', hook: 'ab 15 mm' },
]

export interface Gauge {
  /** Maschen auf 10 cm Breite. */
  stitches: number
  /** Reihen auf 10 cm Höhe. */
  rows: number
}

export interface GaugeResult {
  stitches: number
  rows: number
}

/** Wie viele Maschen und Reihen für ein Maß in cm nötig sind (auf ganze Zahlen gerundet). */
export function fromGauge(
  gauge: Gauge,
  widthCm: number,
  heightCm: number,
): GaugeResult | undefined {
  const values = [gauge.stitches, gauge.rows, widthCm, heightCm]
  if (values.some((v) => !Number.isFinite(v) || v <= 0)) return undefined
  return {
    stitches: Math.round((gauge.stitches / 10) * widthCm),
    rows: Math.round((gauge.rows / 10) * heightCm),
  }
}
