/**
 * config/coverageGate.test.js
 *
 * The coverage thresholds are reachable and CI checks them, so coverage cannot fall unnoticed.
 */

import fs from 'node:fs'
import path from 'node:path'
import { describe, it, expect } from 'vitest'

const read = (file) => fs.readFileSync(path.join(process.cwd(), '..', file), 'utf8')

describe('coverage gate', () => {
  it.each([
    ['lines', 72],
    ['functions', 65],
    ['branches', 61],
    ['statements', 69],
  ])('requires %s of at least the floor %i', (name, floor) => {
    const match = read('teno-web/vite.config.js').match(new RegExp(`${name}:\\s*(\\d+)`))
    expect(Number(match[1])).toBe(floor)
  })

  it('runs in CI', () => {
    expect(read('.github/workflows/ci.yml')).toContain('run: npm run test:coverage')
  })

  it('keeps the report out of git', () => {
    expect(read('teno-web/.gitignore').split('\n')).toContain('coverage')
  })
})
