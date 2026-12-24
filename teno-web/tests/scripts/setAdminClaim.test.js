/**
 * scripts/setAdminClaim.test.js
 *
 * The script that grants the `admin` custom claim, which the rules require for feature flag writes.
 */

import { describe, it, expect, vi } from 'vitest'

async function load() {
  const path = '../../scripts/set-admin-claim.js'
  return import(/* @vite-ignore */ path)
}

function deps(customClaims) {
  const auth = {
    getUser: vi.fn(async () => ({ customClaims })),
    setCustomUserClaims: vi.fn(async () => {}),
  }
  const output = []
  return { auth, output, getAuth: vi.fn(() => auth), write: (line) => output.push(line) }
}

describe('set-admin-claim', () => {
  it('prints the usage and fails without a uid', async () => {
    const { run } = await load()
    for (const args of [[], ['--dry-run']]) {
      const d = deps()
      expect(await run(args, d)).toBe(1)
      expect(d.output.join('\n')).toContain('Usage:')
      expect(d.getAuth).not.toHaveBeenCalled()
    }
  })

  it('changes nothing on a dry run and needs no credentials', async () => {
    const { run } = await load()
    const d = deps()
    expect(await run(['uid-1', '--dry-run'], d)).toBe(0)
    expect(d.getAuth).not.toHaveBeenCalled()
    expect(d.output.join('\n')).toContain('uid-1')
  })

  it('adds the claim and keeps the claims the user already has', async () => {
    const { run } = await load()
    const d = deps({ plan: 'pro' })
    expect(await run(['uid-1'], d)).toBe(0)
    expect(d.auth.setCustomUserClaims).toHaveBeenCalledWith('uid-1', { plan: 'pro', admin: true })
  })

  it('works for a user without claims', async () => {
    const { run } = await load()
    const d = deps(undefined)
    expect(await run(['uid-1'], d)).toBe(0)
    expect(d.auth.setCustomUserClaims).toHaveBeenCalledWith('uid-1', { admin: true })
  })

  it('fails with the reason when the call fails', async () => {
    const { run } = await load()
    const d = deps()
    d.auth.getUser.mockRejectedValue(new Error('no such user'))
    expect(await run(['uid-1'], d)).toBe(1)
    expect(d.output.join('\n')).toContain('no such user')
  })
})
