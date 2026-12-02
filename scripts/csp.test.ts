import { createHash } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { buildCsp, cspPlugin, inlineScriptHashes } from './csp.ts'

const sha = (s: string) => `'sha256-${createHash('sha256').update(s).digest('base64')}'`

describe('inlineScriptHashes', () => {
  it('hasht nur Inline-Skripte, nicht solche mit src', () => {
    const html = `<script>var a = 1</script><script type="module" src="/x.js"></script><script>b()</script>`
    expect(inlineScriptHashes(html)).toEqual([sha('var a = 1'), sha('b()')])
  })
})

describe('buildCsp', () => {
  it('erlaubt nur das Nötige und sperrt Plugins und Fremdformulare', () => {
    const csp = buildCsp({ scriptHashes: [sha('x')], authDomain: 'p.firebaseapp.com' })
    expect(csp).toContain(`script-src 'self' ${sha('x')} https://apis.google.com`)
    expect(csp).toContain('frame-src https://p.firebaseapp.com')
    expect(csp).toContain("object-src 'none'")
    expect(csp).toContain("base-uri 'self'")
    expect(csp).not.toContain("'unsafe-eval'")
    expect(csp).not.toMatch(/script-src[^;]*unsafe-inline/)
  })
  it('sperrt Frames ohne Auth-Domain', () => {
    expect(buildCsp({ scriptHashes: [] })).toContain("frame-src 'none'")
  })
})

describe('cspPlugin', () => {
  const run = (html: string, domain?: string) => {
    const hook = cspPlugin(domain).transformIndexHtml as {
      handler: (html: string) => string
    }
    return hook.handler(html)
  }
  it('setzt die Meta-Angabe direkt nach dem Zeichensatz mit passendem Hash', () => {
    const html = '<head>\n    <meta charset="UTF-8" />\n<script>t()</script></head>'
    const out = run(html, 'p.firebaseapp.com')
    expect(out).toMatch(/<meta charset="UTF-8" \/>\s*<meta http-equiv="Content-Security-Policy"/)
    expect(out).toContain(sha('t()'))
  })
  it('gilt nur für den Build', () => {
    expect(cspPlugin('x').apply).toBe('build')
  })
})
