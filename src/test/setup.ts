import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach, beforeAll } from 'vitest'
import { loadMarkdownRenderer } from '@/lib/markdown'

afterEach(() => cleanup())

// Der Markdown-Renderer lädt in der App erst bei Bedarf nach; in Tests steht er von Anfang an bereit.
beforeAll(async () => {
  await loadMarkdownRenderer()
})
