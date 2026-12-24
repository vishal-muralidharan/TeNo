/**
 * components/ShareModal.attach.test.jsx
 *
 * The caller can share existing items before sharing is turned on, and the owner has no leave button.
 */

import React from 'react'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { describe, it, expect, vi } from 'vitest'
import ShareModal from '../../src/components/ShareModal'

vi.mock('../../src/ThemeContext', () => ({ useTheme: () => ({ styleMode: 'minimal' }) }))
vi.mock('../../src/firebase', () => ({ auth: { currentUser: null }, db: {} }))

const label = {
  id: 'label-1',
  name: 'Kitchen',
  type: 'prompts',
  isShared: false,
  members: { alice: { role: 'owner', name: 'Alice' }, bob: { role: 'editor', name: 'Bob' } },
}

function setup({ uid = 'alice', beforeEnable } = {}) {
  const dbApi = {
    updateLabel: vi.fn().mockResolvedValue(),
    getInviteToken: vi.fn().mockResolvedValue(null),
    setInviteToken: vi.fn().mockResolvedValue(),
  }
  render(<ShareModal label={label} currentUser={{ uid }} onClose={vi.fn()} dbApi={dbApi} beforeEnable={beforeEnable} />)
  return dbApi
}

describe('ShareModal before sharing', () => {
  it('runs the hook before it writes anything', async () => {
    const calls = []
    const beforeEnable = vi.fn(async () => calls.push('hook'))
    const dbApi = setup({ beforeEnable })
    dbApi.setInviteToken.mockImplementation(async () => calls.push('invite'))

    fireEvent.click(screen.getByTitle('enable sharing'))

    await waitFor(() => expect(calls).toEqual(['hook', 'invite']))
    expect(beforeEnable).toHaveBeenCalledWith(label)
  })

  it('leaves sharing off and says so when the hook fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const dbApi = setup({ beforeEnable: vi.fn().mockRejectedValue(new Error('denied')) })

    fireEvent.click(screen.getByTitle('enable sharing'))

    expect(await screen.findByText('could not update sharing, try again.')).toBeInTheDocument()
    expect(dbApi.setInviteToken).not.toHaveBeenCalled()
    expect(dbApi.updateLabel).not.toHaveBeenCalled()
  })

  it('offers the owner no leave button', () => {
    setup()
    expect(screen.queryByTitle(/leave/i)).toBeNull()
  })

  it('offers a member the leave button', () => {
    setup({ uid: 'bob' })
    expect(screen.getByTitle(/leave/i)).toBeInTheDocument()
  })
})
