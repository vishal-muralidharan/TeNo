import { describe, it, expect } from 'vitest'
import { spawnSync } from 'child_process'

// Runs `git check-ignore` from the repo root. Exit 0 means the path is ignored,
// exit 1 means it is not. The paths do not have to exist.
function isIgnored(path) {
  const result = spawnSync('git', ['check-ignore', '-q', '--no-index', path], { cwd: '..' })
  return result.status === 0
}

describe('.gitignore credential patterns', () => {
  it.each([
    'scripts/migration/service-account.json',
    'service-account.json',
    'teno-prod-firebase-adminsdk-1.json',
    'x-adminsdk-1.json',
    'serviceAccountKey.json',
    'key.pem',
  ])('ignores %s', (path) => {
    expect(isIgnored(path)).toBe(true)
  })

  it.each([
    '.env.example',
    'teno-web/.env.example',
    'teno-web/package.json',
    'firestore.rules',
  ])('does not ignore %s', (path) => {
    expect(isIgnored(path)).toBe(false)
  })

  it('still ignores .env files', () => {
    expect(isIgnored('teno-web/.env')).toBe(true)
  })
})
