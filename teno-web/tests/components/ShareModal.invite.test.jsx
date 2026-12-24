/**
 * components/ShareModal.invite.test.jsx
 *
 * The invite token is kept in the owner-only invite document, and only the owner sees the link.
 */

import React from 'react'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { describe, it, expect, vi } from 'vitest'
import ShareModal from '../../src/components/ShareModal'

vi.mock('../../src/ThemeContext', () => ({ useTheme: () => ({ styleMode: 'minimal' }) }))
vi.mock('../../src/firebase', () => ({ auth: { currentUser: null }, db: {} }))

const STORED = 'B'.repeat(22)
const LEGACY = 'L'.repeat(22)

const label = (extra) => ({
  id: 'label-1',
  name: 'Kitchen',
  type: 'links',
  isShared: true,
  members: { alice: { role: 'owner', name: 'Alice' }, bob: { role: 'editor', name: 'Bob' } },
  ...extra,
})

function setup({ uid = 'alice', extra, stored = null, api = {} } = {}) {
  const dbApi = {
    updateLabel: vi.fn().mockResolvedValue(),
    getInviteToken: vi.fn().mockResolvedValue(stored),
    setInviteToken: vi.fn().mockResolvedValue(),
    ...api,
  }
  render(<ShareModal label={label(extra)} currentUser={{ uid }} onClose={vi.fn()} dbApi={dbApi} />)
  return dbApi
}

const link = (token) => screen.queryByText(new RegExp(`/join/${token}`))

describe('ShareModal invite document', () => {
  it('shows the owner the link from the invite document', async () => {
    const dbApi = setup({ stored: STORED })
    await waitFor(() => expect(link(STORED)).toBeTruthy())
    expect(dbApi.getInviteToken).toHaveBeenCalledWith('label-1')
  })

  it('keeps showing an older link stored on the label', async () => {
    const dbApi = setup({ extra: { inviteToken: LEGACY } })
    await waitFor(() => expect(dbApi.getInviteToken).toHaveBeenCalled())
    expect(link(LEGACY)).toBeTruthy()
  })

  it('keeps the older link when the invite document cannot be read', async () => {
    const getInviteToken = vi.fn().mockRejectedValue(new Error('permission-denied'))
    setup({ extra: { inviteToken: LEGACY }, api: { getInviteToken } })
    await waitFor(() => expect(getInviteToken).toHaveBeenCalled())
    expect(link(LEGACY)).toBeTruthy()
  })

  it('shows a member no link and reads no invite document', () => {
    const dbApi = setup({ uid: 'bob', extra: { inviteToken: LEGACY }, stored: STORED })
    expect(link(LEGACY)).toBeNull()
    expect(dbApi.getInviteToken).not.toHaveBeenCalled()
  })

  it('writes the invite document before it turns sharing on', async () => {
    const calls = []
    const dbApi = setup({
      extra: { isShared: false },
      api: {
        setInviteToken: vi.fn(async () => calls.push('invite')),
        updateLabel: vi.fn(async () => calls.push('label')),
      },
    })
    fireEvent.click(screen.getByTitle('enable sharing'))
    await waitFor(() => expect(calls).toEqual(['invite', 'label']))
    const token = dbApi.setInviteToken.mock.calls[0][1]
    expect(dbApi.updateLabel).toHaveBeenCalledWith('label-1', { isShared: true, inviteToken: null })
    await waitFor(() => expect(link(token)).toBeTruthy())
  })

  it('leaves the label alone and reports an error when the invite cannot be written', async () => {
    const dbApi = setup({
      extra: { isShared: false },
      api: { setInviteToken: vi.fn().mockRejectedValue(new Error('permission-denied')) },
    })
    fireEvent.click(screen.getByTitle('enable sharing'))
    await waitFor(() => expect(screen.getByRole('alert')).toBeTruthy())
    expect(dbApi.updateLabel).not.toHaveBeenCalled()
  })

  it('turns sharing off before it deletes the invite document', async () => {
    const calls = []
    const dbApi = setup({
      stored: STORED,
      api: {
        setInviteToken: vi.fn(async () => calls.push('invite')),
        updateLabel: vi.fn(async () => calls.push('label')),
      },
    })
    await waitFor(() => expect(link(STORED)).toBeTruthy())
    fireEvent.click(screen.getByTitle('disable sharing'))
    await waitFor(() => expect(calls).toEqual(['label', 'invite']))
    expect(dbApi.updateLabel).toHaveBeenCalledWith('label-1', { isShared: false, inviteToken: null })
    expect(dbApi.setInviteToken).toHaveBeenCalledWith('label-1', null)
  })
})
