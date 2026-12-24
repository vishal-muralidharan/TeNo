/**
 * lib/fetchJson.test.js
 *
 * API calls from the client give up after a while and say something readable when the answer
 * is not JSON, for example the HTML page of a bad deploy.
 */

import fs from 'node:fs'
import path from 'node:path'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

const load = () => import(path.join(process.cwd(), 'src', 'lib', 'fetchJson.js'))
const read = (file) => fs.readFileSync(path.join(process.cwd(), 'src', file), 'utf8')

const reply = (body, { status = 200, type = 'application/json; charset=utf-8' } = {}) =>
  new Response(typeof body === 'string' ? body : JSON.stringify(body), { status, headers: { 'content-type': type } })

// A request that never answers, and fails as fetch does when it is aborted.
const stalled = (url, { signal }) =>
  new Promise((_, reject) => {
    signal.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')))
  })

beforeEach(() => {
  vi.useFakeTimers()
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('fetchJson', () => {
  it('returns the parsed body, passes the options on and clears its timer', async () => {
    const fetch = vi.fn(async () => reply({ ok: 1 }))
    vi.stubGlobal('fetch', fetch)
    const { fetchJson } = await load()

    await expect(fetchJson('/api/x', { method: 'POST', body: 'b' })).resolves.toEqual({ ok: 1 })
    expect(fetch).toHaveBeenCalledWith('/api/x', expect.objectContaining({ method: 'POST', body: 'b', signal: expect.anything() }))
    expect(vi.getTimerCount()).toBe(0)
  })

  it.each([
    ['the error the server names', reply({ error: 'Not allowed' }, { status: 403 }), 'Not allowed'],
    ['a plain failure when it names none', reply({}, { status: 500 }), 'request failed'],
    ['a page that is not JSON', reply('<html></html>', { type: 'text/html' }), 'unexpected server response'],
    ['an error page that is not JSON', reply('Bad gateway', { status: 502, type: 'text/plain' }), 'unexpected server response'],
  ])('throws %s', async (_, response, message) => {
    vi.stubGlobal('fetch', vi.fn(async () => response))
    const { fetchJson } = await load()
    await expect(fetchJson('/api/x')).rejects.toThrow(message)
  })

  it.each([
    ['15 seconds by default', undefined, 15000],
    ['the time it is given', 60000, 60000],
  ])('gives up after %s', async (_, timeoutMs, expected) => {
    vi.stubGlobal('fetch', vi.fn(stalled))
    const { fetchJson } = await load()
    let failure
    const call = fetchJson('/api/x', {}, timeoutMs).catch((error) => {
      failure = error
    })

    await vi.advanceTimersByTimeAsync(expected - 1)
    expect(failure).toBeUndefined()
    await vi.advanceTimersByTimeAsync(1)
    await call
    expect(failure.message).toBe('request timed out')
  })

  it('passes a network error on', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => {
      throw new TypeError('Failed to fetch')
    }))
    const { fetchJson } = await load()
    await expect(fetchJson('/api/x')).rejects.toThrow('Failed to fetch')
  })
})

describe('API calls in the app', () => {
  it.each(['pages/JoinSharedLabelPage.jsx', 'api/user.js', 'api/labels.js'])('%s goes through fetchJson', (file) => {
    const source = read(file)
    expect(source).toContain('fetchJson(')
    expect(source).not.toMatch(/\bfetch\(/)
  })

  it('gives account deletion a full minute, since it removes every document', () => {
    expect(read('api/user.js')).toMatch(/60000\)/)
  })
})
