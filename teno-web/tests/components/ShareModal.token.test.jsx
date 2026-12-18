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
  const dbApi = { updateLabel: vi.fn().mockResolvedValue() }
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

describe('ShareModal invite token', () => {
  it('enabling sharing with a 12 character token stores a new 22 character token', async () => {
    const { dbApi } = setup({ isShared: false, inviteToken: 'abcdef123456' })
    fireEvent.click(screen.getByTitle('Enable sharing'))
    await waitFor(() => expect(dbApi.updateLabel).toHaveBeenCalledTimes(1))
    const [id, patch] = dbApi.updateLabel.mock.calls[0]
    expect(id).toBe('label-1')
    expect(patch.isShared).toBe(true)
    expect(patch.inviteToken).toMatch(/^[A-Za-z0-9_-]{22}$/)
    expect(patch.inviteToken).not.toBe('abcdef123456')
  })

  it('enabling sharing with no token stores a 22 character token', async () => {
    const { dbApi } = setup({ isShared: false, inviteToken: null })
    fireEvent.click(screen.getByTitle('Enable sharing'))
    await waitFor(() => expect(dbApi.updateLabel).toHaveBeenCalledTimes(1))
    expect(dbApi.updateLabel.mock.calls[0][1].inviteToken).toMatch(/^[A-Za-z0-9_-]{22}$/)
  })

  it('enabling sharing keeps an existing 22 character token', async () => {
    const existing = 'A'.repeat(22)
    const { dbApi } = setup({ isShared: false, inviteToken: existing })
    fireEvent.click(screen.getByTitle('Enable sharing'))
    await waitFor(() => expect(dbApi.updateLabel).toHaveBeenCalledTimes(1))
    expect(dbApi.updateLabel.mock.calls[0][1].inviteToken).toBe(existing)
  })

  it('disabling sharing writes inviteToken null', async () => {
    const { dbApi } = setup({ isShared: true, inviteToken: 'A'.repeat(22) })
    fireEvent.click(screen.getByTitle('Disable sharing'))
    await waitFor(() => expect(dbApi.updateLabel).toHaveBeenCalledTimes(1))
    expect(dbApi.updateLabel.mock.calls[0][1]).toEqual({ isShared: false, inviteToken: null })
  })
})
