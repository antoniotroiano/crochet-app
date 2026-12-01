// Erzeugt die PNG-Icons und das Favicon aus scripts/icon.svg. Aufruf: npm run icons
import { readFile, writeFile } from 'node:fs/promises'
import sharp from 'sharp'

const source = await readFile(new URL('./icon.svg', import.meta.url))
const out = (name) => new URL(`../public/${name}`, import.meta.url)

const png = (size) => sharp(source, { density: 384 }).resize(size, size).png().toBuffer()

await writeFile(out('pwa-192x192.png'), await png(192))
await writeFile(out('pwa-512x512.png'), await png(512))
await writeFile(out('maskable-icon-512x512.png'), await png(512)) // Motiv liegt in der Sicherheitszone
await writeFile(out('apple-touch-icon.png'), await png(180))

// Favicon: gleiches Motiv mit abgerundeten Ecken
const rounded = source
  .toString()
  .replace(
    '<rect width="512" height="512" fill="#e11d48"/>',
    '<rect width="512" height="512" rx="112" fill="#e11d48"/>',
  )
await writeFile(out('favicon.svg'), rounded)
console.log('Icons geschrieben nach public/')
