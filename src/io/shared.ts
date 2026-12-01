import { z } from 'zod'
import { difficultySchema } from '@/domain/pattern'

/** Erlaubt auch `null` (KI-Ausgaben) und z. B. „Anfänger“ statt `anfaenger`. */
export const nn = <T extends z.ZodType>(s: T) => s.nullish()

export const difficultyIn = z.preprocess(
  (v) => (typeof v === 'string' ? v.trim().toLowerCase().replace('ä', 'ae') : v),
  difficultySchema,
)
