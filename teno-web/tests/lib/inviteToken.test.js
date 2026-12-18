import { describe, it, expect } from 'vitest'
import { generateInviteToken, MIN_INVITE_TOKEN_LENGTH } from '../../src/lib/inviteToken'

describe('generateInviteToken', () => {
  it('returns a 22 character base64url string', () => {
    const token = generateInviteToken()
    expect(MIN_INVITE_TOKEN_LENGTH).toBe(22)
    expect(token).toHaveLength(22)
    expect(token).toMatch(/^[A-Za-z0-9_-]{22}$/)
  })

  it('10000 tokens are all distinct', () => {
    const seen = new Set()
    for (let i = 0; i < 10000; i += 1) seen.add(generateInviteToken())
    expect(seen.size).toBe(10000)
  })
})
