/** Dateiname aus einem Titel: Umlaute ersetzt, nur a–z, 0–9 und Bindestriche. */
export function safeFileName(title: string, fallback = 'anleitung'): string {
  const name = title
    .toLowerCase()
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/ß/g, 'ss')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
    .replace(/-+$/g, '')
  return name || fallback
}

/** Lädt Text als Datei herunter (Blob + Download-Link). */
export function downloadTextFile(fileName: string, text: string, mime: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: `${mime};charset=utf-8` }))
  const a = document.createElement('a')
  a.href = url
  a.download = fileName
  document.body.append(a)
  a.click()
  a.remove()
  // Nicht sofort freigeben: Safari und die iOS-PWA brechen den Download sonst teils ab.
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
