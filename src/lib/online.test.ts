import { describe, expect, it, vi } from 'vitest'
import { awaitIfOnline } from './online'

describe('awaitIfOnline', () => {
  it('wartet online auf das Promise und reicht Fehler weiter', async () => {
    let done = false
    await awaitIfOnline(
      new Promise<void>((r) => setTimeout(() => ((done = true), r()), 5)),
      () => true,
    )
    expect(done).toBe(true)
    await expect(awaitIfOnline(Promise.reject(new Error('x')), () => true)).rejects.toThrow('x')
  })
  it('wartet offline nicht und loggt spätere Fehler', async () => {
    const err = vi.spyOn(console, 'error').mockImplementation(() => {})
    const never = new Promise<void>(() => {})
    await awaitIfOnline(never, () => false) // kehrt sofort zurück
    await awaitIfOnline(Promise.reject(new Error('später')), () => false)
    await new Promise((r) => setTimeout(r, 0))
    expect(err).toHaveBeenCalledOnce()
  })
})
