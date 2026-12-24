import React from 'react'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { describe, it, expect, vi } from 'vitest'
import ShareModal from '../../src/components/ShareModal'

vi.mock('../../src/ThemeContext', () => ({
  useTheme: () => ({ styleMode: 'minimal' }),
}))

vi.mock('../../src/firebase', () => ({
  auth: { currentUser: { uid: 'alice', getIdToken: vi.fn().mockResolvedValue('tok-abc') } },
  db: {},
}))

const baseLabel = {
  id: 'label-1',
  name: 'Prompts',
  type: 'prompts',
  members: { alice: { role: 'owner', name: 'Alice', email: 'a@example.com' } },
}

function setup(overrides) {
  const dbApi = {
    updateLabel: vi.fn().mockResolvedValue(),
    getInviteToken: vi.fn().mockResolvedValue(null),
    setInviteToken: vi.fn().mockResolvedValue(),
  }
  render(
    <ShareModal
      label={{ ...baseLabel, ...overrides }}
      currentUser={{ uid: 'alice' }}
      onClose={vi.fn()}
      dbApi={dbApi}
    />
  )
  return { dbApi }
}

// The token goes to the invite document, and the label field is cleared so an older link stops working.
async function enable(overrides) {
  const { dbApi } = setup(overrides)
  fireEvent.click(screen.getByTitle('enable sharing'))
  await waitFor(() => expect(dbApi.updateLabel).toHaveBeenCalledTimes(1))
  expect(dbApi.updateLabel).toHaveBeenCalledWith('label-1', { isShared: true, inviteToken: null })
  expect(dbApi.setInviteToken).toHaveBeenCalledTimes(1)
  const [id, token] = dbApi.setInviteToken.mock.calls[0]
  expect(id).toBe('label-1')
  return token
}

describe('ShareModal invite token', () => {
  const SHORT_TOKEN = 's'.repeat(12)

  it('enabling sharing with a 12 character token stores a new 22 character token', async () => {
    const token = await enable({ isShared: false, inviteToken: SHORT_TOKEN })
    expect(token).toMatch(/^[A-Za-z0-9_-]{22}$/)
    expect(token).not.toBe(SHORT_TOKEN)
  })

  it('enabling sharing with no token stores a 22 character token', async () => {
    expect(await enable({ isShared: false, inviteToken: null })).toMatch(/^[A-Za-z0-9_-]{22}$/)
  })

  it('enabling sharing keeps an existing 22 character token', async () => {
    const existing = 'A'.repeat(22)
    expect(await enable({ isShared: false, inviteToken: existing })).toBe(existing)
  })

  it('disabling sharing clears the label field and the invite document', async () => {
    const { dbApi } = setup({ isShared: true, inviteToken: 'A'.repeat(22) })
    fireEvent.click(screen.getByTitle('disable sharing'))
    await waitFor(() => expect(dbApi.setInviteToken).toHaveBeenCalledWith('label-1', null))
    expect(dbApi.updateLabel).toHaveBeenCalledWith('label-1', { isShared: false, inviteToken: null })
  })
})
