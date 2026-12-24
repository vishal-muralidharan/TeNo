import { describe, it, expect } from 'vitest'
import { readFileSync } from 'fs'

const FILES = {
  web: '../teno-web/vercel.json',
  extension: '../teno-extension/vercel.json',
}

const REQUIRED = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'X-Frame-Options': 'DENY',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  'Strict-Transport-Security': 'max-age=31536000',
}

function load(name) {
  return JSON.parse(readFileSync(FILES[name], 'utf8'))
}

function headerMap(config) {
  const entry = (config.headers || []).find((h) => h.source === '/(.*)')
  return Object.fromEntries((entry?.headers || []).map((h) => [h.key, h.value]))
}

describe.each(['web', 'extension'])('%s vercel.json security headers', (name) => {
  it('has the five security headers and a report-only CSP', () => {
    const headers = headerMap(load(name))
    for (const [key, value] of Object.entries(REQUIRED)) {
      expect(headers[key]).toBe(value)
    }
    const csp = headers['Content-Security-Policy-Report-Only']
    expect(csp).toContain("default-src 'self'")
    expect(csp).toContain("frame-ancestors 'none'")
    expect(csp).toContain("object-src 'none'")
    expect(csp).toContain('https://icon.horse')
    expect(csp).toContain('https://fonts.googleapis.com')
    expect(headers['Content-Security-Policy']).toBeUndefined()
  })
})

describe('rewrites are kept', () => {
  it('web rewrites every page, but not the API, to the app', () => {
    expect(load('web').rewrites).toEqual([{ source: '/((?!api/).*)', destination: '/index.html' }])
  })

  it('extension keeps its three rewrites', () => {
    expect(load('extension').rewrites).toHaveLength(3)
  })
})
