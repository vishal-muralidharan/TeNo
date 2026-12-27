/**
 * components/inputLimits.test.js [ui-title-length]
 *
 * Short fields stop at the sizes firestore.rules accepts. Long fields have no cap: a cap
 * cuts a pasted value without saying so, and the older per-user layout has no limit.
 */

import { readFileSync } from 'fs'
import { describe, it, expect } from 'vitest'
import { TITLE_MAX, clipTitle } from '../../src/lib/titles'

const sources = {
  PromptEditorModal: readFileSync('src/components/PromptEditorModal.jsx', 'utf8'),
  LinkStorer: readFileSync('src/components/LinkStorer.jsx', 'utf8'),
}

function element(component, id) {
  const source = sources[component]
  const start = source.indexOf(`id="${id}"`)
  expect(start).toBeGreaterThan(-1)
  return source.slice(start, source.indexOf('/>', start))
}

describe('input limits', () => {
  it('caps titles at 20 characters, also when one is filled in', () => {
    expect(TITLE_MAX).toBe(20)
    expect(clipTitle('a page title far longer than the limit')).toBe('a page title far lon')
    expect(clipTitle(`${'a'.repeat(19)}😀`)).toBe('a'.repeat(19))
    expect(clipTitle(undefined)).toBe('')
  })

  it.each([
    ['PromptEditorModal', 'prompt-title', 'TITLE_MAX'],
    ['PromptEditorModal', 'prompt-label', 100],
    ['LinkStorer', 'add-nickname', 'TITLE_MAX'],
    ['LinkStorer', 'add-label', 100],
    ['LinkStorer', 'edit-nickname', 'TITLE_MAX'],
    ['LinkStorer', 'edit-label', 100],
  ])('%s %s takes at most %s characters', (component, id, max) => {
    expect(element(component, id)).toContain(`maxLength={${max}}`)
  })

  it.each([
    ['PromptEditorModal', 'prompt-content'],
    ['LinkStorer', 'add-url'],
    ['LinkStorer', 'add-description'],
    ['LinkStorer', 'edit-url'],
    ['LinkStorer', 'edit-altUrl'],
    ['LinkStorer', 'edit-description'],
  ])('%s %s never cuts a pasted value', (component, id) => {
    expect(element(component, id)).not.toContain('maxLength')
  })
})
