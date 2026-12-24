// The project rules in CLAUDE.md that a text scan can check, for both apps.
import { readFileSync, readdirSync } from 'node:fs'
import path from 'node:path'
import { describe, it, expect } from 'vitest'

const roots = ['src', 'api', '../teno-extension/src']

// Dirent.isFile() is false for the lib symlink, so the shared files are read once.
const files = roots.flatMap((root) => readdirSync(root, { withFileTypes: true, recursive: true })
  .filter((entry) => entry.isFile() && /\.(js|jsx)$/.test(entry.name))
  .map((entry) => path.join(entry.parentPath, entry.name)))

const offenders = (pattern) => files.flatMap((file) => [...readFileSync(file, 'utf8').matchAll(pattern)]
  .map((match) => `${file}: ${match[0]}`))

describe('project rules', () => {
  it('reads the sources of both apps', () => {
    expect(files.some((file) => file.startsWith('src'))).toBe(true)
    expect(files.some((file) => file.startsWith('../teno-extension'))).toBe(true)
  })

  it.each([
    ['console.log or console.debug', /console\.(log|debug)\(/g],
    ['browser dialogs', /(?<![\w.])(window\.)?(alert|confirm|prompt)\(/g],
    ['eval', /(?<![\w.])eval\(/g],
    ['innerHTML', /innerHTML|dangerouslySetInnerHTML/g],
    ['a new tab link without rel', /<a\b(?![^>]*\brel=)[^>]*target="_blank"[^>]*>/g],
    ['window.open without noopener', /window\.open\((?![^)]*noopener)[^)]*'_blank'[^)]*\)/g],
  ])('has no %s', (name, pattern) => {
    expect(offenders(pattern)).toEqual([])
  })
})
