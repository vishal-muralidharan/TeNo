/**
 * api/handlers-load.test.js
 *
 * The other API tests mock firebase-admin, so they stay green when a function cannot even load.
 * This one loads each function in a real Node process with require() of ES modules switched off,
 * which is how the deployed functions failed on Vercel (ERR_REQUIRE_ESM).
 *
 * delete-account is not listed: it is still broken on purpose until it deletes all of a user's data.
 */

import { describe, it, expect } from 'vitest'
import { execFileSync } from 'node:child_process'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

const sendGet = (name) => {
  const url = pathToFileURL(path.join(process.cwd(), 'api', `${name}.js`)).href
  const script = `
    const { default: handler } = await import(${JSON.stringify(url)})
    const res = { status(code) { process.stdout.write('status ' + code); return this }, json() {} }
    await handler({ method: 'GET' }, res)
  `
  const env = { ...process.env }
  delete env.FIREBASE_SERVICE_ACCOUNT

  return execFileSync(
    process.execPath,
    ['--no-experimental-require-module', '--input-type=module', '-e', script],
    // tests/ holds no .env.local, so the function reads no real settings.
    { cwd: path.join(process.cwd(), 'tests'), env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
  )
}

describe('API functions load without require() of ES modules', () => {
  it.each(['joinLabel', 'removeMember'])('%s loads and refuses a GET', (name) => {
    expect(sendGet(name)).toContain('status 405')
  }, 30000)
})
