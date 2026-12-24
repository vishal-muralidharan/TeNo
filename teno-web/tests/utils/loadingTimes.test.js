/**
 * utils/loadingTimes.test.js
 *
 * The loading screen no longer holds a ready dashboard back for 2 seconds.
 */

import fs from 'node:fs'
import path from 'node:path'
import { describe, it, expect } from 'vitest'

const read = (file) => fs.readFileSync(path.join(process.cwd(), 'src', file), 'utf8')
const times = () => import(path.join(process.cwd(), 'src', 'lib', 'timing.js'))

describe('minimum loading times', () => {
  it('are short', async () => {
    expect(await times()).toMatchObject({ MIN_LOAD_MS: 300, STYLE_CHANGE_MS: 400 })
  })

  it.each([
    ['App.jsx', 'MIN_LOAD_MS', '2000'],
    ['ThemeContext.jsx', 'STYLE_CHANGE_MS', '1800'],
  ])('%s waits for %s', (file, name, old) => {
    const source = read(file)
    expect(source).toContain(`}, ${name})`)
    expect(source).not.toContain(`}, ${old})`)
  })
})
