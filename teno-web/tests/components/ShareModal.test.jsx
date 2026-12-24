import React from 'react'
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import ShareModal from '../../src/components/ShareModal'

vi.mock('../../src/ThemeContext', () => ({
  useTheme: () => ({ styleMode: 'minimal' }),
}))

vi.mock('../../src/firebase', () => ({
  auth: { currentUser: { uid: 'alice', getIdToken: vi.fn().mockResolvedValue('tok-abc') } },
  db: {},
}))

const label = {
  id: 'label-1',
  name: 'Kitchen',
  type: 'links',
  isShared: true,
  inviteToken: 'abc123',
  members: {
    alice: { role: 'owner', name: 'Alice', email: 'a@example.com' },
    bob: { role: 'editor', name: 'Bob', email: 'b@example.com' },
  },
}

function setup(currentUid) {
  const dbApi = { updateLabel: vi.fn().mockResolvedValue() }
  const onClose = vi.fn()
  render(<ShareModal label={label} currentUser={{ uid: currentUid }} onClose={onClose} dbApi={dbApi} />)
  return { dbApi, onClose }
}

// The rows and the confirm step use the same words, so look inside the confirm step.
const confirmButton = (question, name) => within(screen.getByText(question).parentElement).getByRole('button', { name })

beforeEach(() => {
  globalThis.fetch = vi.fn().mockResolvedValue({ headers: new Headers({ 'content-type': 'application/json' }), ok: true, json: async () => ({ success: true }) })
})

describe('ShareModal member removal', () => {
  it('owner kick posts labelId and targetUid to /api/removeMember with the token in the header', async () => {
    setup('alice')
    fireEvent.click(screen.getAllByTitle('[ remove ]')[0])
    fireEvent.click(confirmButton('remove this member?', '[ remove ]'))
    await waitFor(() => expect(globalThis.fetch).toHaveBeenCalledTimes(1))
    const [url, init] = globalThis.fetch.mock.calls[0]
    expect(url).toBe('/api/removeMember')
    expect(JSON.parse(init.body)).toEqual({ labelId: 'label-1', targetUid: 'bob' })
    expect(init.headers.Authorization).toBe('Bearer tok-abc')
  })

  it('kick never calls dbApi.updateLabel with a members.* key', async () => {
    const { dbApi } = setup('alice')
    fireEvent.click(screen.getAllByTitle('[ remove ]')[0])
    fireEvent.click(confirmButton('remove this member?', '[ remove ]'))
    await waitFor(() => expect(globalThis.fetch).toHaveBeenCalled())
    const keys = dbApi.updateLabel.mock.calls.flatMap((c) => Object.keys(c[1] || {}))
    expect(keys.some((k) => k.startsWith('members.'))).toBe(false)
  })

  it('member leave closes the modal after a successful response', async () => {
    const { onClose } = setup('bob')
    fireEvent.click(screen.getByTitle('[ leave ]'))
    fireEvent.click(confirmButton('leave "Kitchen"?', '[ leave ]'))
    await waitFor(() => expect(onClose).toHaveBeenCalled())
    expect(JSON.parse(globalThis.fetch.mock.calls[0][1].body).targetUid).toBe('bob')
  })

  it('a 403 response shows its error text with role alert and keeps the modal open', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({ headers: new Headers({ 'content-type': 'application/json' }), ok: false, json: async () => ({ error: 'Only the owner can remove members' }) })
    const { onClose } = setup('alice')
    fireEvent.click(screen.getAllByTitle('[ remove ]')[0])
    fireEvent.click(confirmButton('remove this member?', '[ remove ]'))
    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('Only the owner can remove members')
    expect(onClose).not.toHaveBeenCalled()
  })
})
