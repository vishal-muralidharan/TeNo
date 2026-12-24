/**
 * components/inputLimits.test.js
 *
 * The inputs stop at the sizes firestore.rules accepts, so a long entry is not rejected on save.
 */

import { readFileSync } from 'fs'
import { describe, it, expect } from 'vitest'

const LIMITS = {
  PromptEditorModal: { 'prompt-title': 200, 'prompt-label': 100, 'prompt-content': 100000 },
  LinkStorer: {
    'add-nickname': 200, 'add-url': 2048, 'add-label': 100, 'add-description': 1000,
    'edit-nickname': 200, 'edit-url': 2048, 'edit-altUrl': 2048, 'edit-label': 100, 'edit-description': 1000,
  },
}

describe.each(Object.entries(LIMITS))('%s input limits', (component, limits) => {
  const source = readFileSync(`src/components/${component}.jsx`, 'utf8')

  it.each(Object.entries(limits))('%s takes at most %i characters', (id, max) => {
    const start = source.indexOf(`id="${id}"`)
    expect(start).toBeGreaterThan(-1)
    const element = source.slice(start, source.indexOf('/>', start))
    expect(element).toContain(`maxLength={${max}}`)
  })
})
