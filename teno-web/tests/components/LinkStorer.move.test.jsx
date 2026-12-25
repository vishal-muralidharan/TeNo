/** Modern theme: cards slide to their new place, and end up there. */

import React from 'react'
import { it, expect, vi, afterEach } from 'vitest'
import { act, cleanup, render } from '@testing-library/react'

vi.mock('../../src/ThemeContext', () => ({ useTheme: () => ({ styleMode: 'modern' }) }))
vi.mock('../../src/firebase', () => ({ auth: {}, db: {} }))

import LinkStorer from '../../src/components/LinkStorer'

afterEach(() => { cleanup(); vi.useRealTimers(); vi.restoreAllMocks() })

it('moves the other cards up after one is gone, also when the tab has moved', () => {
  vi.useFakeTimers()
  let paneTop = 100
  // jsdom has no layout, so each card is 50px below the one before it
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function rect() {
    const cards = [...document.querySelectorAll('.list-item[data-link-id]')]
    return { top: paneTop + Math.max(0, cards.indexOf(this)) * 50, left: 0 }
  })
  const items = ['a', 'b', 'c'].map((id, sortKey) => ({ id, nickname: id, url: `https://${id}.com`, domain: `${id}.com`, sortKey }))
  let send
  const dbApi = {
    subscribeLabelOrder: (_name, callback) => { callback({ exists: () => false }); return vi.fn() },
    subscribeLabelsForSection: (_type, callback) => { callback({ docs: [] }); return vi.fn() },
    subscribeEntries: (_name, callback) => { send = (list) => callback({ docs: list.map((item) => ({ id: item.id, data: () => item })) }); send(items); return vi.fn() },
  }
  render(<LinkStorer user={{ uid: 'u1' }} dbApi={dbApi} />)
  const shifts = () => [...document.querySelectorAll('.list-item[data-link-id]')].map((el) => el.style.transform)

  paneTop = -300
  act(() => send(items.slice(1)))
  expect(shifts()).toEqual(['translate(0px, 50px)', 'translate(0px, 50px)'])
  act(() => vi.advanceTimersByTime(20))
  expect(shifts()).toEqual(['translate(0px)', 'translate(0px)'])
  act(() => vi.advanceTimersByTime(500))
  expect(shifts()).toEqual(['none', 'none'])
})
