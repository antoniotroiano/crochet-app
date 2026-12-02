import { z } from 'zod'
import {
  MAX_IMAGES_PER_PATTERN,
  MAX_THUMB_CHARS,
  imageSizeProblem,
  type FullImage,
} from '@/domain/image'
import { patternSchema, type Pattern } from '@/domain/pattern'
import { cleanProgress } from '@/domain/progress'
import { fail, ok, type ImportError, type Result } from './result'
import { prepareText } from './text'
import { zodIssuesToImportErrors } from './zodErrors'

export const BACKUP_FORMAT = 'crochet-backup'
export const BACKUP_VERSION = 1

/** IDs aus der Datei landen in Firestore-Pfaden: nur sichere Zeichen (nanoid und Auto-IDs passen). */
const idSchema = z
  .string()
  .regex(
    /^[A-Za-z0-9_-]{1,64}$/,
    'Die ID darf nur Buchstaben, Ziffern, „_“ und „-“ enthalten (höchstens 64 Zeichen).',
  )

const imageSchema = z.object({
  id: idSchema,
  data: z.string().startsWith('data:image/'),
  thumb: z.string().startsWith('data:image/'),
  width: z.number().int().nonnegative(),
  height: z.number().int().nonnegative(),
  caption: z.string().max(199).optional(),
  createdAt: z.number(),
})

const backupPatternSchema = patternSchema
  .omit({ ownerId: true, deletedAt: true })
  .extend({
    id: idSchema,
    images: z.array(imageSchema).max(MAX_IMAGES_PER_PATTERN).default([]),
  })
  .superRefine((p, ctx) => {
    const seenImages = new Set<string>()
    p.images.forEach((img, i) => {
      if (seenImages.has(img.id)) {
        ctx.addIssue({
          code: 'custom',
          path: ['images', i, 'id'],
          message: 'Diese Foto-ID kommt in dieser Anleitung mehrfach vor.',
        })
      }
      seenImages.add(img.id)
    })
    if (p.title.length >= 200) {
      ctx.addIssue({
        code: 'custom',
        path: ['title'],
        message: 'Der Titel ist zu lang (höchstens 199 Zeichen).',
      })
    }
    if (p.coverThumb !== undefined && p.coverThumb.length >= MAX_THUMB_CHARS) {
      ctx.addIssue({
        code: 'custom',
        path: ['coverThumb'],
        message: 'Das Titelbild-Vorschaubild ist zu groß.',
      })
    }
    p.images.forEach((img, i) => {
      const problem = imageSizeProblem(img.data, img.thumb)
      if (problem) ctx.addIssue({ code: 'custom', path: ['images', i], message: problem })
    })
  })

/** Eine Anleitung aus einem Backup, bereit zum Wiederherstellen (ohne ownerId; mit Fotos). */
export type BackupPattern = Omit<Pattern, 'ownerId' | 'deletedAt'> & { images: FullImage[] }

export interface BackupItem {
  /** Kurzer Name für Fehlermeldungen („Eintrag 2“, sonst der Titel). */
  label: string
  result: Result<BackupPattern, ImportError[]>
}

export interface ParsedBackup {
  exportedAt?: string
  items: BackupItem[]
}

/**
 * Backup mit Fortschritt, Fotos (Data-URLs) und Zeitstempeln. Nur aktive Anleitungen, der Papierkorb fehlt.
 * `imagesByPattern` ist nach Anleitungs-ID geordnet (ältestes Foto zuerst).
 */
export function exportBackup(
  patterns: readonly Pattern[],
  imagesByPattern: Readonly<Record<string, readonly FullImage[]>>,
  now: Date = new Date(),
): string {
  const data = {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt: now.toISOString(),
    patterns: patterns.map(({ ownerId: _ownerId, deletedAt: _deletedAt, ...p }) => {
      void _ownerId
      void _deletedAt
      return {
        ...p,
        images: (imagesByPattern[p.id] ?? []).map((img) => ({
          id: img.id,
          data: img.data,
          thumb: img.thumb,
          width: img.width,
          height: img.height,
          caption: img.caption,
          createdAt: img.createdAt,
        })),
      }
    }),
  }
  return JSON.stringify(data) + '\n'
}

function readJson(text: string): unknown {
  const t = prepareText(text)
  if (!t.startsWith('{')) return undefined
  try {
    return JSON.parse(t)
  } catch {
    return undefined
  }
}

/**
 * Liest ein Backup. `undefined`, wenn der Text gar kein Backup ist (dann bleibt der normale Import zuständig).
 * Ungültige Einträge stören die anderen nicht; eine falsche Version oder Struktur liefert einen Fehler.
 */
export function parseBackup(text: string): Result<ParsedBackup, ImportError[]> | undefined {
  const data = readJson(text)
  if (
    typeof data !== 'object' ||
    data === null ||
    (data as { format?: unknown }).format !== BACKUP_FORMAT
  ) {
    return undefined
  }
  const b = data as { version?: unknown; exportedAt?: unknown; patterns?: unknown }
  if (b.version !== BACKUP_VERSION) {
    return fail([
      {
        path: 'version',
        message: `Diese Backup-Version wird nicht unterstützt (erwartet: ${BACKUP_VERSION}).`,
      },
    ])
  }
  if (!Array.isArray(b.patterns)) {
    return fail([{ path: 'patterns', message: '„patterns“ muss eine Liste von Anleitungen sein.' }])
  }
  const seenIds = new Set<string>()
  const items = b.patterns.map((entry: unknown, i): BackupItem => {
    const parsed = backupPatternSchema.safeParse(entry)
    const title = (entry as { title?: unknown } | null)?.title
    const label = typeof title === 'string' && title.trim() ? title.trim() : `Eintrag ${i + 1}`
    if (!parsed.success) {
      return {
        label,
        result: fail(
          zodIssuesToImportErrors(parsed.error).map((e) => ({
            ...e,
            path: e.path ? `patterns[${i}].${e.path}` : `patterns[${i}]`,
          })),
        ),
      }
    }
    const p = parsed.data
    if (seenIds.has(p.id)) {
      return {
        label,
        result: fail([
          {
            path: `patterns[${i}].id`,
            message: 'Diese Anleitungs-ID kommt in der Datei mehrfach vor.',
          },
        ]),
      }
    }
    seenIds.add(p.id)
    const hasCover =
      p.coverImageId !== undefined && p.images.some((img) => img.id === p.coverImageId)
    const withCover = hasCover ? p : { ...p, coverImageId: undefined, coverThumb: undefined }
    return {
      label,
      result: ok({ ...withCover, progress: cleanProgress(withCover, withCover.progress) }),
    }
  })
  return ok({ exportedAt: typeof b.exportedAt === 'string' ? b.exportedAt : undefined, items })
}
