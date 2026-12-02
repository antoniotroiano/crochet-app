import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const m = vi.hoisted(() => ({
  calls: [] as string[],
  pending: vi.fn(),
  initCount: 0,
}))

vi.mock('firebase/app', () => ({ initializeApp: () => ({}) }))
vi.mock('firebase/firestore', () => ({
  initializeFirestore: () => ({ id: ++m.initCount }),
  persistentLocalCache: () => ({}),
  persistentMultipleTabManager: () => ({}),
  waitForPendingWrites: (db: unknown) => m.pending(db),
  terminate: (db: { id: number }) => {
    m.calls.push(`terminate${db.id}`)
    return Promise.resolve()
  },
  clearIndexedDbPersistence: (db: { id: number }) => {
    m.calls.push(`clear${db.id}`)
    return Promise.resolve()
  },
}))

import { clearLocalData, getDb, hasPendingWrites } from './app'

beforeEach(async () => {
  vi.stubEnv('VITE_FIREBASE_API_KEY', 'k')
  vi.stubEnv('VITE_FIREBASE_AUTH_DOMAIN', 'd')
  vi.stubEnv('VITE_FIREBASE_PROJECT_ID', 'p')
  vi.stubEnv('VITE_FIREBASE_APP_ID', 'a')
  m.calls.length = 0
  m.initCount = 0
  m.pending.mockReset()
  await clearLocalData() // sauberer Ausgangszustand (kein Firestore)
  m.calls.length = 0
})
afterEach(() => {
  vi.unstubAllEnvs()
  vi.useRealTimers()
})

describe('clearLocalData', () => {
  it('tut ohne gestartetes Firestore nichts', async () => {
    await clearLocalData()
    expect(m.calls).toEqual([])
  })
  it('beendet Firestore, leert den Cache und lässt die nächste Anmeldung eine neue Instanz bekommen', async () => {
    const first = getDb()
    expect(getDb()).toBe(first)
    await clearLocalData()
    expect(m.calls).toEqual(['terminate1', 'clear1'])
    expect(getDb()).not.toBe(first)
  })
  it('wirft nicht, wenn das Leeren scheitert (z. B. zweiter Tab)', async () => {
    getDb()
    const fs = await import('firebase/firestore')
    vi.spyOn(fs, 'clearIndexedDbPersistence').mockRejectedValueOnce(new Error('in use'))
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    await expect(clearLocalData()).resolves.toBeUndefined()
    expect(warn).toHaveBeenCalled()
  })
})

describe('hasPendingWrites', () => {
  it('ist false ohne Firestore', async () => {
    expect(await hasPendingWrites()).toBe(false)
    expect(m.pending).not.toHaveBeenCalled()
  })
  it('ist false, wenn alles bestätigt ist', async () => {
    getDb()
    m.pending.mockResolvedValue(undefined)
    expect(await hasPendingWrites()).toBe(false)
  })
  it('ist true, wenn die Bestätigung ausbleibt (offline)', async () => {
    getDb()
    vi.useFakeTimers()
    m.pending.mockReturnValue(new Promise(() => {}))
    const result = hasPendingWrites(1500)
    await vi.advanceTimersByTimeAsync(1500)
    expect(await result).toBe(true)
  })
})
