// Erzeugt die PNG-Icons und das Favicon aus scripts/icon.svg. Aufruf: npm run icons
import { readFile, writeFile } from 'node:fs/promises'
import sharp from 'sharp'

const source = await readFile(new URL('./icon.svg', import.meta.url))
const out = (name) => new URL(`../public/${name}`, import.meta.url)

const png = (size) => sharp(source, { density: 384 }).resize(size, size).png().toBuffer()

await writeFile(out('pwa-192x192.png'), await png(192))
await writeFile(out('pwa-512x512.png'), await png(512))

// Maskable: Android schneidet bis auf einen Kreis (Radius 40 %) zu. Deshalb das Motiv kleiner auf
// die Grundfarbe setzen; die weiche Kreismaske blendet den Kachelrand der Vorlage aus.
const fade = Buffer.from(
  '<svg width="512" height="512"><defs><radialGradient id="g" gradientUnits="userSpaceOnUse" cx="256" cy="256" r="290"><stop offset="0.89" stop-color="#000"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient></defs><rect width="512" height="512" fill="url(#g)"/></svg>',
)
const faded = await sharp(await png(512))
  .composite([{ input: fade, blend: 'dest-in' }])
  .png()
  .toBuffer()
const motif = await sharp(faded).resize(400, 400).png().toBuffer()
// Grundfarbe aus der Vorlage lesen (Punkt neben dem Motiv)
const [r, g, b] = await sharp(await png(512))
  .extract({ left: 256, top: 40, width: 1, height: 1 })
  .raw()
  .toBuffer()
await writeFile(
  out('maskable-icon-512x512.png'),
  await sharp({ create: { width: 512, height: 512, channels: 4, background: { r, g, b, alpha: 1 } } })
    .composite([{ input: motif, gravity: 'centre' }])
    .png()
    .toBuffer(),
)
await writeFile(out('apple-touch-icon.png'), await png(180))

await writeFile(out('favicon-32.png'), await png(32))
await writeFile(out('favicon-16.png'), await png(16))

// Favicon: gleiches Motiv mit abgerundeten Ecken. Das Motiv ist ein Rasterbild; verkleinert
// eingebettet bleibt die Datei klein (sie steht auch in der Kopfzeile und im Offline-Cache).
const small = (await png(192)).toString('base64')
await writeFile(
  out('favicon.svg'),
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><clipPath id="r"><rect width="512" height="512" rx="56"/></clipPath><image width="512" height="512" clip-path="url(#r)" href="data:image/png;base64,${small}"/></svg>\n`,
)
console.log('Icons geschrieben nach public/')
