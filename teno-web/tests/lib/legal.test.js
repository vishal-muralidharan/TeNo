import { describe, it, expect } from 'vitest'
import { hasCurrentTerms, termsConsentFields } from '../../src/lib/legal'

describe('hasCurrentTerms', () => {
  it('accepts what the consent form writes', () => {
    expect(hasCurrentTerms(termsConsentFields())).toBe(true)
  })

  it('asks again for an older, missing or refused version', () => {
    expect(hasCurrentTerms({ ...termsConsentFields(), termsVersion: '2020-01-01' })).toBe(false)
    expect(hasCurrentTerms({ agreed_to_terms: true })).toBe(false)
    expect(hasCurrentTerms({ ...termsConsentFields(), agreed_to_terms: false })).toBe(false)
    expect(hasCurrentTerms(null)).toBe(false)
  })
})
