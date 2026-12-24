/**
 * components/LinkStorer.alturl.test.jsx
 *
 * An alternate URL is always saved with a scheme, also when its host starts with "http".
 */

import React from 'react'
import { describe, it, expect, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import LinkStorer from '../../src/components/LinkStorer'

vi.mock('../../src/ThemeContext', () => ({ useTheme: vi.fn(() => ({ styleMode: 'minimal' })) }))

const ITEM = { id: 'l1', nickname: 'Bin', url: 'https://a.com', domain: 'a.com', label: '', description: '', isFavorite: false, createdAt: null }

async function editAltUrl(value) {
  const user = userEvent.setup()
  const subscribe = (snapshot) => vi.fn((_, cb) => (cb(snapshot), vi.fn()))
  const dbApi = {
    subscribeEntries: subscribe({ docs: [{ id: ITEM.id, data: () => ITEM }] }),
    subscribeLabelOrder: subscribe({ exists: () => false }),
    subscribeLabelsForSection: subscribe({ docs: [] }),
    updateEntry: vi.fn().mockResolvedValue(undefined),
  }
  render(<LinkStorer collectionName="saved_links" title="Saved Links" user={{ uid: 'u1' }} dbApi={dbApi} />)

  await user.click(document.querySelector('.menu-wrapper .icon-btn'))
  await user.click(screen.getByRole('button', { name: /Edit/i }))
  await user.type(screen.getByPlaceholderText('Alt URL (optional)'), value)
  await user.click(document.querySelector('.custom-modal button.btn-primary'))

  await waitFor(() => expect(dbApi.updateEntry).toHaveBeenCalledOnce())
  return dbApi.updateEntry.mock.calls[0][2]
}

describe('alternate URL scheme', () => {
  it.each([
    ['httpbin.org', 'https://httpbin.org'],
    ['http://a.org', 'http://a.org'],
    ['https://a.org', 'https://a.org'],
  ])('saves %s as %s', async (typed, saved) => {
    expect((await editAltUrl(typed)).altUrl).toBe(saved)
  })
})
