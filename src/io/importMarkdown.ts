import fm from 'front-matter'
import { z } from 'zod'
import type { PatternDraft } from '@/domain/pattern'
import { buildDraft, limitErrors, type SectionInput } from './build'
import { fail, ok, type ImportError, type Result } from './result'
import { difficultyIn, nn } from './shared'
import { prepareText } from './text'
import { zodIssuesToImportErrors } from './zodErrors'

const text = z.union([z.string(), z.number()]).transform(String)
const list = z.union([z.array(text), text.transform((s) => s.split(','))])

const metaIn = z.object({
  title: nn(text),
  description: nn(text),
  category: nn(text),
  tags: nn(list),
  difficulty: nn(difficultyIn),
  hookSize: nn(text),
  yarn: nn(text),
  materials: nn(list),
  gauge: nn(text),
  abbreviations: nn(z.record(z.string(), text)),
  notes: nn(text),
})

const NOTES_HEADINGS = ['notizen', 'notiz', 'notes']
const HEADING = /^#{2,6}\s+(.+?)(?:\s+#+)?\s*$/
const H1 = /^#\s+(.+?)\s*$/
const LIST_ITEM = /^ {0,3}(?:[-*+]|\d+[.)])\s+(.*)$/
const LABEL = /^([^:()]{1,24}?)\s*:\s*(.*)$/

/** Eine Reihe aus einer Textzeile (ohne Größen und Gruppen). */
export interface ParsedRowLine {
  label?: string
  instruction: string
  stitchCount?: number
  repeat?: number
}

/** „R3–5: 12 fM (12) x3“ → Reihe. Label nur, wenn es wie ein Label aussieht. */
export function parseRowLine(raw: string): ParsedRowLine {
  let rest = raw.trim().replace(/^(\*\*|__)(.+?)\1/, '$2')
  let label: string | undefined
  const m = LABEL.exec(rest)
  if (m) {
    const candidate = m[1].trim()
    const looksLikeInstruction = /^\d/.test(candidate) && /\p{L}/u.test(candidate)
    if (candidate && !candidate.includes(',') && !looksLikeInstruction) {
      label = candidate
      rest = m[2]
    }
  }
  let stitchCount: number | undefined
  let repeat: number | undefined
  for (let i = 0; i < 2; i++) {
    const r = /(?:^|\s)[x×]\s*(\d+)\s*$/i.exec(rest)
    if (r && repeat === undefined) {
      repeat = Number(r[1])
      rest = rest.slice(0, r.index).trimEnd()
      continue
    }
    const s = /(?:^|\s)\((\d+)(?:\s*(?:M|Maschen|Mas\.))?\)\s*$/i.exec(rest)
    if (s && stitchCount === undefined) {
      stitchCount = Number(s[1])
      rest = rest.slice(0, s.index).trimEnd()
      continue
    }
    break
  }
  return { label, instruction: rest.trim(), stitchCount, repeat }
}

/** „Arme x2“ → Titel „Arme“, 2 Durchgänge. Ohne Zahl bleibt der Titel unverändert. */
export function splitSectionRepeat(heading: string): { title: string; repeat?: number } {
  const m = /^(.*?)\s+[x×]\s*(\d+)$/i.exec(heading)
  if (!m || !m[1].trim() || Number(m[2]) < 2) return { title: heading }
  return { title: m[1].trim(), repeat: Number(m[2]) }
}

interface MutableSection {
  title: string
  repeat?: number
  noteLines: string[]
  rows: ParsedRowLine[]
}

const tidy = (lines: string[]) =>
  lines
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()

export function importMarkdown(input: string): Result<PatternDraft, ImportError[]> {
  const src = prepareText(input)
  let attributes: unknown
  let body: string
  try {
    const parsed = fm<unknown>(src)
    attributes = parsed.attributes
    body = parsed.body
  } catch (e) {
    const detail = e instanceof Error ? ` (${e.message.split('\n')[0]})` : ''
    return fail([
      {
        path: 'frontmatter',
        message: `Der Kopfbereich zwischen --- ist kein gültiges YAML${detail}.`,
      },
    ])
  }
  const meta = metaIn.safeParse(attributes ?? {})
  if (!meta.success) return fail(zodIssuesToImportErrors(meta.error))
  const m = meta.data

  const descLines: string[] = []
  const sections: MutableSection[] = []
  let current: MutableSection | null = null
  let notesLines: string[] | null = null
  let h1Title: string | undefined
  let lastWasRow = false

  for (const line of body.split('\n')) {
    const heading = HEADING.exec(line)
    if (heading) {
      const title = heading[1].trim()
      lastWasRow = false
      if (NOTES_HEADINGS.includes(title.toLowerCase())) {
        notesLines = []
        current = null
      } else {
        notesLines = null
        current = { ...splitSectionRepeat(title), noteLines: [], rows: [] }
        sections.push(current)
      }
      continue
    }
    const h1 = !current && !notesLines ? H1.exec(line) : null
    if (h1) {
      h1Title ??= h1[1]
      continue
    }
    if (notesLines) {
      notesLines.push(line)
      continue
    }
    const item = LIST_ITEM.exec(line)
    if (item) {
      if (!current) {
        current = { title: 'Anleitung', noteLines: [], rows: [] }
        sections.push(current)
      }
      current.rows.push(parseRowLine(item[1]))
      lastWasRow = true
      continue
    }
    if (line.trim() === '') {
      lastWasRow = false
      ;(current ? current.noteLines : descLines).push('')
      continue
    }
    if (current && lastWasRow && /^\s+\S/.test(line)) {
      const last = current.rows[current.rows.length - 1]
      last.instruction = `${last.instruction} ${line.trim()}`.trim()
      continue
    }
    lastWasRow = false
    ;(current ? current.noteLines : descLines).push(line)
  }

  const title = m.title ?? h1Title
  if (!title || !title.trim()) {
    return fail([
      {
        path: 'title',
        message:
          'Pflichtfeld fehlt. Ergänze „title:“ im Kopfbereich oder eine Überschrift „# Titel“.',
      },
    ])
  }

  const sectionInputs: SectionInput[] = sections.map((s) => ({
    title: s.title,
    repeat: s.repeat,
    notes: tidy(s.noteLines),
    rows: s.rows,
  }))
  const draft = buildDraft({
    title,
    description: m.description ?? tidy(descLines),
    category: m.category ?? undefined,
    tags: m.tags ?? undefined,
    difficulty: m.difficulty ?? undefined,
    hookSize: m.hookSize ?? undefined,
    yarn: m.yarn ?? undefined,
    materials: m.materials ?? undefined,
    gauge: m.gauge ?? undefined,
    abbreviations: m.abbreviations ?? undefined,
    notes: m.notes ?? (notesLines ? tidy(notesLines) : undefined),
    sections: sectionInputs,
  })
  const problems = limitErrors(draft)
  return problems.length > 0 ? fail(problems) : ok(draft)
}
