/**
 * utils/nodeVersion.test.js
 *
 * CI, the Vercel functions and contributors use one Node major. It is set in .nvmrc.
 */

import fs from 'node:fs'
import path from 'node:path'
import { describe, it, expect } from 'vitest'

const read = (file) => fs.readFileSync(path.join(process.cwd(), '..', file), 'utf8')
const major = () => read('.nvmrc').trim()

describe('Node version', () => {
  it('is pinned to 24', () => {
    expect(major()).toBe('24')
  })

  it.each(['teno-web', 'teno-extension'])('%s asks for the same major in package.json and its lockfile', (app) => {
    expect(JSON.parse(read(`${app}/package.json`)).engines).toEqual({ node: `${major()}.x` })
    expect(JSON.parse(read(`${app}/package-lock.json`)).packages[''].engines).toEqual({ node: `${major()}.x` })
  })

  it('is what every CI job installs', () => {
    const ci = read('.github/workflows/ci.yml')
    const setups = ci.match(/actions\/setup-node@/g)
    expect(ci.match(/node-version-file: \.nvmrc/g)).toHaveLength(setups.length)
    expect(ci).not.toMatch(/node-version:/)
  })

  it('is the one the README names', () => {
    expect(read('README.md')).toContain(`Node.js ${major()}`)
  })
})
