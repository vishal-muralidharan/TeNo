import React from 'react'
import { describe, it, expect, vi } from 'vitest'
import { render, fireEvent, waitFor } from '@testing-library/react'

import LinkStorer from '../../src/components/LinkStorer'

vi.mock('../../src/ThemeContext', () => ({ useTheme: vi.fn() }))
import { useTheme } from '../../src/ThemeContext'

const BASE = { domain: 'a.com', label: '', description: '', isFavorite: false }

function renderStorer(links) {
  vi.mocked(useTheme).mockReturnValue({ styleMode: 'minimal' })
  const dbApi = {
    subscribeEntries: vi.fn((_, cb) => {
      cb({ docs: links.map((l) => ({ id: l.id, data: () => l })) })
      return vi.fn()
    }),
    subscribeLabelOrder: vi.fn((_, cb) => {
      cb({ exists: () => false })
      return vi.fn()
    }),
    subscribeLabelsForSection: vi.fn((_, cb) => {
      cb({ docs: [] })
      return vi.fn()
    }),
    addEntry: vi.fn().mockResolvedValue(undefined),
    updateEntry: vi.fn().mockResolvedValue(undefined),
    deleteEntry: vi.fn().mockResolvedValue(undefined),
    updateLabelOrder: vi.fn().mockResolvedValue(undefined),
    createOrGetLabel: vi.fn().mockResolvedValue('label-id-1'),
  }
  render(
    <LinkStorer
      collectionName="saved_links"
      title="Saved Links"
      user={{ uid: 'u1', displayName: 'Alice', email: 'alice@test.com' }}
      dbApi={dbApi}
    />
  )
  return { dbApi }
}

const rowIds = () => [...document.querySelectorAll('[data-link-id]')].map((el) => el.getAttribute('data-link-id'))

describe('link order uses sortKey and never rewrites createdAt', () => {
  it('shows links ordered by sortKey, falling back to createdAt', () => {
    renderStorer([
      { ...BASE, id: 'a', nickname: 'A', url: 'https://a.com', createdAt: { seconds: 1 }, sortKey: 5000 },
      { ...BASE, id: 'b', nickname: 'B', url: 'https://b.com', createdAt: { seconds: 2 } },
      { ...BASE, id: 'c', nickname: 'C', url: 'https://c.com', createdAt: { seconds: 3 }, sortKey: 1500 },
    ])
    expect(rowIds()).toEqual(['c', 'b', 'a'])
  })

  it('unstar updates isFavorite false, favoritedAt null and sortKey 0 and never createdAt', async () => {
    const { dbApi } = renderStorer([
      { ...BASE, id: 'a', nickname: 'A', url: 'https://a.com', createdAt: { seconds: 1 }, isFavorite: true, favoritedAt: '2020-01-01T00:00:00.000Z' },
    ])
    fireEvent.click(document.querySelector('[data-link-id="a"] button.icon-btn.favorited'))
    await waitFor(() => expect(dbApi.updateEntry).toHaveBeenCalledTimes(1))
    expect(dbApi.updateEntry).toHaveBeenCalledWith('saved_links', 'a', { isFavorite: false, favoritedAt: null, sortKey: 0 })
  })

  it('move up writes numeric sortKey values and never createdAt', async () => {
    const { dbApi } = renderStorer([
      { ...BASE, id: 'a', nickname: 'A', url: 'https://a.com', createdAt: { seconds: 1 } },
      { ...BASE, id: 'b', nickname: 'B', url: 'https://b.com', createdAt: { seconds: 2 } },
    ])
    expect(rowIds()).toEqual(['a', 'b'])
    const up = document.querySelector('[data-link-id="b"] .order-controls button')
    fireEvent.click(up)
    await waitFor(() => expect(dbApi.updateEntry).toHaveBeenCalledTimes(2))
    const byId = Object.fromEntries(dbApi.updateEntry.mock.calls.map((c) => [c[1], c[2]]))
    for (const patch of Object.values(byId)) {
      expect(Object.keys(patch)).toEqual(['sortKey'])
      expect(Number.isFinite(patch.sortKey)).toBe(true)
    }
    expect(byId.b.sortKey).toBeLessThan(byId.a.sortKey)
  })
})

describe('a section reorder that fails', () => {
  it('says so on the page', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const { dbApi } = renderStorer([
      { ...BASE, id: 'a', nickname: 'A', url: 'https://a.com', label: 'one' },
      { ...BASE, id: 'b', nickname: 'B', url: 'https://b.com', label: 'two' },
    ])
    dbApi.updateLabelOrder.mockRejectedValue(new Error('denied'))

    fireEvent.click(document.querySelector('button[title="Move section down"]:not([disabled])'))

    await waitFor(() => expect(document.querySelector('[role="alert"]')?.textContent).toBe('could not reorder, try again.'))
  })
})
