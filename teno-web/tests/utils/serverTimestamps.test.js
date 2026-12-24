/**
 * utils/serverTimestamps.test.js
 *
 * The server, not the device clock, dates what the apps write. A link starred a moment ago still
 * has no server time locally, so the lists read it with an estimate to keep it in place.
 */

import fs from 'node:fs'
import path from 'node:path'
import { describe, it, expect } from 'vitest'

const root = path.join(process.cwd(), '..')

const sources = (dir) =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name)
    if (entry.isSymbolicLink()) return []
    if (entry.isDirectory()) return sources(full)
    return /\.(js|jsx)$/.test(entry.name) ? [full] : []
  })

const files = ['teno-web/src', 'teno-extension/src'].flatMap((dir) => sources(path.join(root, dir)))
const clientDate = /\b(lastClickedAt|favoritedAt|updatedAt|createdAt)\s*:\s*new Date\(\)\.toISOString\(\)/

describe('timestamps written to Firestore', () => {
  it('never come from the device clock', () => {
    const offenders = files.filter((file) => clientDate.test(fs.readFileSync(file, 'utf8'))).map((file) => path.relative(root, file))
    expect(offenders).toEqual([])
  })

  it.each(['teno-web', 'teno-extension'])('%s sorts starred links with an estimate of a pending time', (app) => {
    const source = fs.readFileSync(path.join(root, app, 'src/components/LinkStorer.jsx'), 'utf8')
    expect(source).toContain("d.data({ serverTimestamps: 'estimate' })")
  })
})
