/**
 * components/JoinSharedLabelPage.body.test.jsx
 *
 * The join page sends only the invite token and the ID token. The server reads the name and email itself.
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
  it('posts inviteToken and idToken only', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ status: 'joined' }) })
    render(
      <MemoryRouter initialEntries={['/join/abc']}>
        <Routes>
          <Route path="/join/:token" element={<JoinSharedLabelPage />} />
        </Routes>
      </MemoryRouter>,
    )
    await waitFor(() => expect(globalThis.fetch).toHaveBeenCalled())
    expect(JSON.parse(globalThis.fetch.mock.calls[0][1].body)).toEqual({ inviteToken: 'abc', idToken: 'id-token' })
  })
})
