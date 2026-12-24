/**
 * api/health.test.js
 *
 * A check that the functions are deployed and start. It needs no credentials.
 */

import { describe, it, expect, vi } from 'vitest'
import health from '../../api/health.js'

const call = (method) => {
  const res = { status: vi.fn().mockReturnThis(), json: vi.fn() }
  health({ method, headers: {} }, res)
  return { status: res.status.mock.calls[0][0], body: res.json.mock.calls[0][0] }
}

describe('api/health', () => {
  it('answers GET with 200 ok', () => {
    expect(call('GET')).toEqual({ status: 200, body: { status: 'ok' } })
  })

  it('refuses other methods', () => {
    expect(call('POST').status).toBe(405)
  })
})
