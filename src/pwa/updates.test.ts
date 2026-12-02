import { beforeEach, describe, expect, it, vi } from 'vitest'
import { checkForUpdate, setRegistration } from './updates'

const reg = (extra: Partial<ServiceWorkerRegistration> = {}) =>
  ({ update: vi.fn(() => Promise.resolve()), ...extra }) as unknown as ServiceWorkerRegistration

beforeEach(() => setRegistration(undefined))

describe('checkForUpdate', () => {
  it('meldet „unsupported“ ohne Service Worker', async () => {
    expect(await checkForUpdate()).toBe('unsupported')
  })
  it('fragt beim Server nach und meldet „current“, wenn nichts Neues kommt', async () => {
    const r = reg()
    setRegistration(r)
    expect(await checkForUpdate()).toBe('current')
    expect(r.update).toHaveBeenCalled()
  })
  it('meldet „loading“, wenn eine neue Version gerade installiert wird', async () => {
    setRegistration(reg({ installing: {} as ServiceWorker }))
    expect(await checkForUpdate()).toBe('loading')
  })
  it('meldet „failed“, wenn die Anfrage scheitert', async () => {
    setRegistration(reg({ update: vi.fn(() => Promise.reject(new Error('x'))) }))
    expect(await checkForUpdate()).toBe('failed')
  })
})
