import { createHash } from 'node:crypto'
import type { Plugin } from 'vite'

/** SHA-256-Hashes (CSP-Schreibweise) aller Inline-Skripte ohne `src`. */
export function inlineScriptHashes(html: string): string[] {
  const hashes: string[] = []
  for (const m of html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi)) {
    hashes.push(`'sha256-${createHash('sha256').update(m[1]).digest('base64')}'`)
  }
  return hashes
}

/**
 * Baut die Content-Security-Policy. `authDomain` (z. B. `x.firebaseapp.com`) darf für die
 * Anmeldung als Frame eingebunden werden; ohne Angabe bleibt `frame-src` leer (= gesperrt).
 */
export function buildCsp(options: { scriptHashes: string[]; authDomain?: string }): string {
  const frame = options.authDomain ? `https://${options.authDomain}` : "'none'"
  return [
    "default-src 'self'",
    `script-src 'self' ${options.scriptHashes.join(' ')} https://apis.google.com`.replace(
      / +/g,
      ' ',
    ),
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: https://lh3.googleusercontent.com",
    "font-src 'self'",
    "connect-src 'self' https://firestore.googleapis.com https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://www.googleapis.com",
    `frame-src ${frame}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join('; ')
}

/**
 * Fügt beim Build eine CSP als `<meta>` ein (GitHub Pages kann keine Header setzen). Im Dev-Server
 * bleibt sie aus, weil Vite dort Inline-Skripte und WebSockets für HMR braucht.
 */
export function cspPlugin(authDomain: string | undefined): Plugin {
  return {
    name: 'maschenwerk-csp',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler(html) {
        const csp = buildCsp({ scriptHashes: inlineScriptHashes(html), authDomain })
        const meta = `<meta http-equiv="Content-Security-Policy" content="${csp}" />`
        // Als erstes Element im <head> (nach dem Zeichensatz), damit sie vor allen Ladevorgängen gilt.
        return html.replace(/(<meta charset="UTF-8"\s*\/?>)/i, `$1\n    ${meta}`)
      },
    },
  }
}
