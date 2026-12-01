import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: { environment: 'node', include: ['rules-tests/**/*.spec.ts'], fileParallelism: false },
})
