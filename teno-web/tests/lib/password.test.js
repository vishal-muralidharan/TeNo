/**
 * lib/password.test.js
 *
 * One password rule for sign-up and for changing the password, in the web app and the extension.
 */

import fs from 'node:fs'
import path from 'node:path'
import { describe, it, expect } from 'vitest'

const load = () => import(path.join(process.cwd(), 'src', 'lib', 'password.js'))
const read = (file) => fs.readFileSync(path.join(process.cwd(), '..', file), 'utf8')

describe('password policy', () => {
  it('accepts 8 characters with upper, lower, number and symbol', async () => {
    const { isStrongPassword } = await load()
    expect(isStrongPassword('Abcde1!x')).toBe(true)
  })

  it.each([
    ['7 characters', 'Abcd1!x'],
    ['no upper case', 'abcde1!x'],
    ['no lower case', 'ABCDE1!X'],
    ['no number', 'Abcdef!x'],
    ['no symbol', 'Abcdef1x'],
  ])('rejects %s', async (_, password) => {
    const { isStrongPassword } = await load()
    expect(isStrongPassword(password)).toBe(false)
  })

  it('has one message that names every requirement', async () => {
    const { PASSWORD_POLICY_MESSAGE } = await load()
    expect(PASSWORD_POLICY_MESSAGE).toBe(
      'Password must be at least 8 characters long and include an uppercase letter, a lowercase letter, a number, and a special character.',
    )
  })

  it.each([
    'teno-web/src/pages/LoginPage.jsx',
    'teno-web/src/pages/SettingsPage.jsx',
    'teno-extension/src/pages/LoginPage.jsx',
    'teno-extension/src/pages/SettingsPage.jsx',
  ])('%s uses the shared rule and none of its own', (file) => {
    const source = read(file)
    expect(source).toContain("from '../lib/password'")
    expect(source).not.toContain('function isStrongPassword')
    expect(source).not.toMatch(/newPassword\.length\s*</)
  })
})
