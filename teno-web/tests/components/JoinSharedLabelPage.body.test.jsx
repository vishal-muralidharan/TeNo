/**
 * components/JoinSharedLabelPage.body.test.jsx
 *
 * The join page sends the invite token in the body and the ID token in the header. The server reads the name and email itself.
 */

import React from 'react'
import { render, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, it, expect, vi } from 'vitest'
import JoinSharedLabelPage from '../../src/pages/JoinSharedLabelPage'

vi.mock('../../src/firebase', () => ({ auth: {}, db: {} }))

vi.mock('firebase/auth', () => ({
  onAuthStateChanged: vi.fn((auth, callback) => {
    callback({ displayName: 'Alice', email: 'a@example.com', getIdToken: async () => 'id-token' })
    return () => {}
  }),
}))

describe('JoinSharedLabelPage request', () => {
  it('posts the invite token only, with the ID token in the header', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({ headers: new Headers({ 'content-type': 'application/json' }), ok: true, json: async () => ({ status: 'joined' }) })
    render(
      <MemoryRouter initialEntries={['/join/abc']}>
        <Routes>
          <Route path="/join/:token" element={<JoinSharedLabelPage />} />
        </Routes>
      </MemoryRouter>,
    )
    await waitFor(() => expect(globalThis.fetch).toHaveBeenCalled())
    const [, init] = globalThis.fetch.mock.calls[0]
    expect(JSON.parse(init.body)).toEqual({ inviteToken: 'abc' })
    expect(init.headers.Authorization).toBe('Bearer id-token')
  })
})
