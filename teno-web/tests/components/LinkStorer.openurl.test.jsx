import React from 'react'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, fireEvent } from '@testing-library/react'

import LinkStorer from '../../src/components/LinkStorer'

vi.mock('../../src/ThemeContext', () => ({ useTheme: vi.fn() }))
import { useTheme } from '../../src/ThemeContext'

const BASE = { nickname: 'Item', domain: 'a.com', label: '', description: '', isFavorite: false, createdAt: null }

function renderStorer(links, onLinkOpen) {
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
      onLinkOpen={onLinkOpen}
    />
  )
}

describe('LinkStorer opens only http and https links', () => {
  let openSpy

  beforeEach(() => {
    openSpy = vi.spyOn(window, 'open').mockReturnValue(null)
  })

  afterEach(() => {
    openSpy.mockRestore()
  })

  it('opens an https link in a new tab with noopener and noreferrer', () => {
    const onLinkOpen = vi.fn()
    renderStorer([{ ...BASE, id: 'ok', url: 'https://a.com/x' }], onLinkOpen)
    fireEvent.click(document.querySelector('[data-link-id="ok"]'))
    expect(openSpy).toHaveBeenCalledWith('https://a.com/x', '_blank', 'noopener,noreferrer')
    expect(onLinkOpen).toHaveBeenCalledTimes(1)
  })

  it('does not open a javascript: link and does not count it as opened', () => {
    const onLinkOpen = vi.fn()
    renderStorer([{ ...BASE, id: 'bad', url: 'javascript:alert(1)' }], onLinkOpen)
    fireEvent.click(document.querySelector('[data-link-id="bad"]'))
    expect(openSpy).not.toHaveBeenCalled()
    expect(onLinkOpen).not.toHaveBeenCalled()
  })

  it('does not open a data: link', () => {
    renderStorer([{ ...BASE, id: 'bad2', url: 'data:text/html,x' }], vi.fn())
    fireEvent.click(document.querySelector('[data-link-id="bad2"]'))
    expect(openSpy).not.toHaveBeenCalled()
  })
})
