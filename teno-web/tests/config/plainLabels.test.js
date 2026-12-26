/**
 * config/plainLabels.test.js [ui-plain-labels]
 *
 * Labels are plain words in both themes and both apps: no square brackets around them and no
 * underscores between words. Terminal command syntax such as "open [nickname]" is not a label.
 */

import { readFileSync, readdirSync } from 'fs'
import { join } from 'path'
import { describe, it, expect } from 'vitest'

const files = (dir, extension) => readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
  const path = join(dir, entry.name)
  if (entry.isDirectory()) return files(path, extension)
  return entry.name.endsWith(extension) ? [path] : []
})

const SOURCES = ['src', '../teno-extension/src']

/** The lines of these files that match, as "file:line text" so a failure says where to look. */
const matches = (paths, pattern) => paths.flatMap((path) => readFileSync(path, 'utf8')
  .split('\n')
  .flatMap((line, index) => (pattern.test(line) ? [`${path}:${index + 1} ${line.trim()}`] : [])))

describe('plain labels', () => {
  const translations = ['src/utils/themeTranslations.js']

  it('keeps square brackets out of every translated label', () => {
    expect(matches(translations, /^\s*(minimal|modern):.*[[\]]/)).toEqual([])
  })

  it('keeps underscores out of every translated label', () => {
    expect(matches(translations, /^\s*(minimal|modern):.*[a-z]_[a-z]/)).toEqual([])
  })

  it('writes no bracketed label straight into a component', () => {
    const components = SOURCES.flatMap((dir) => files(dir, '.jsx'))
    // A quote or tag followed by "[ ", "[+" or "[x]", which is how a bracket label starts
    const found = matches(components, /(['"`>]|&gt;)\s*(&gt; )?\[( |\+|[a-z]+\]|\$\{)/)
    // Terminal output numbers its lines as "[0]", the number that "rm done [index]" takes
    expect(found.filter((line) => !line.includes('pushOutputLine('))).toEqual([])
  })

  it('draws no square brackets from the stylesheets', () => {
    const styles = SOURCES.flatMap((dir) => files(dir, '.css'))
    expect(matches(styles, /content:\s*["'][[\]]/)).toEqual([])
  })
})
