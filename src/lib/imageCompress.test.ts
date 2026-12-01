import { describe, expect, it, vi } from 'vitest'
import { compressImage, encodeWithin, type Encoded } from './imageCompress'

const enc = (size: number): Encoded => ({
  blob: new Blob([new Uint8Array(size)]),
  width: 1,
  height: 1,
})

describe('encodeWithin', () => {
  it('nimmt die erste Stufe, wenn sie klein genug ist', async () => {
    const encode = vi.fn(() => Promise.resolve(enc(100)))
    await encodeWithin(1000, encode)
    expect(encode).toHaveBeenCalledOnce()
    expect(encode).toHaveBeenCalledWith(0.8, 1)
  })
  it('senkt erst die Qualität, dann die Maße', async () => {
    const calls: [number, number][] = []
    const result = await encodeWithin(1000, (q, s) => {
      calls.push([q, s])
      return Promise.resolve(enc(s < 1 ? 500 : 5000))
    })
    expect(calls.slice(0, 5).map((c) => c[0])).toEqual([0.8, 0.7, 0.6, 0.5, 0.4])
    expect(calls.slice(0, 5).every((c) => c[1] === 1)).toBe(true)
    expect(calls[5]).toEqual([0.8, 0.8])
    expect(result.blob.size).toBe(500)
  })
  it('wirft, wenn nichts klein genug wird', async () => {
    await expect(encodeWithin(10, () => Promise.resolve(enc(5000)))).rejects.toThrow(/komprimieren/)
  })
})

describe('compressImage', () => {
  it('lehnt Nicht-Bilder ab', async () => {
    await expect(compressImage(new File(['x'], 'a.txt', { type: 'text/plain' }))).rejects.toThrow(
      /keine Bilddatei/,
    )
  })
  it('meldet nicht lesbare Bilder verständlich', async () => {
    vi.stubGlobal('createImageBitmap', () => Promise.reject(new Error('kaputt')))
    await expect(compressImage(new File(['x'], 'a.png', { type: 'image/png' }))).rejects.toThrow(
      /nicht geöffnet/,
    )
    vi.unstubAllGlobals()
  })
})
