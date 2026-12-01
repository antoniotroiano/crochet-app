import { afterEach, describe, expect, it, vi } from 'vitest'
import { downloadTextFile, safeFileName } from './download'

describe('safeFileName', () => {
  it('ersetzt Umlaute und Sonderzeichen', () => {
    expect(safeFileName('Süßer Bär: Größe M!')).toBe('suesser-baer-groesse-m')
    expect(safeFileName('Café Décor')).toBe('cafe-decor')
  })
  it('hat einen Ersatz für leere Namen und begrenzt die Länge', () => {
    expect(safeFileName('???')).toBe('anleitung')
    expect(safeFileName('a'.repeat(100)).length).toBeLessThanOrEqual(60)
  })
})

describe('downloadTextFile', () => {
  afterEach(() => vi.restoreAllMocks())
  it('klickt einen Download-Link mit dem Dateinamen', () => {
    const create = vi.fn(() => 'blob:x')
    const revoke = vi.fn()
    Object.assign(URL, { createObjectURL: create, revokeObjectURL: revoke })
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      expect(this.download).toBe('wal.json')
      expect(this.href).toBe('blob:x')
    })
    downloadTextFile('wal.json', '{}', 'application/json')
    expect(click).toHaveBeenCalledOnce()
    expect(revoke).toHaveBeenCalledWith('blob:x')
    expect(document.querySelector('a[download]')).toBeNull()
  })
})
