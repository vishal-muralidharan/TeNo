// The tab panes are moved with a transform, so a fixed dialog inside one is placed against the
// pane and can open off screen. Dialogs belong on the page body, as in the web app.
import { describe, it, expect, vi, afterEach } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import LinkStorer from '../src/components/LinkStorer.jsx'
import Reminders from '../src/components/Reminders.jsx'

vi.mock('../src/firebase', () => ({ auth: {}, db: {} }))

const user = { uid: 'u' }
const snapshot = (items) => ({ docs: items.map((item, i) => ({ id: `id${i}`, data: () => item })) })
const subscribe = (items) => (...args) => {
  args.find((arg) => typeof arg === 'function')(snapshot(items))
  return vi.fn()
}

const linkApi = {
  subscribeLabelsForSection: () => vi.fn(),
  subscribeLabelOrder: (_, cb) => {
    cb({ exists: () => false })
    return vi.fn()
  },
  subscribeEntries: subscribe([{ domain: 'a.com', label: 'work', nickname: 'A', url: 'https://a.com' }]),
}

const overlayParent = () => document.querySelector('.custom-modal-overlay').parentElement

describe('extension dialogs', () => {
  afterEach(cleanup)

  it.each(['edit', 'delete'])('puts the %s link dialog on the page body', (action) => {
    render(<LinkStorer user={user} dbApi={linkApi} />)

    fireEvent.click(document.querySelector('.menu-wrapper button'))
    fireEvent.click(screen.getByRole('button', { name: new RegExp(`^${action}$`, 'i') }))

    expect(overlayParent()).toBe(document.body)
  })

  it('puts the delete label dialog on the page body', () => {
    render(<LinkStorer user={user} dbApi={linkApi} />)

    fireEvent.click(screen.getByTitle(/delete label/i))

    expect(overlayParent()).toBe(document.body)
  })

  it('puts the reminder dialogs on the page body', () => {
    render(<Reminders user={user} dbApi={{ subscribeLabelsForSection: () => vi.fn(), subscribeReminders: subscribe([{ text: 'Call', label: '' }]) }} />)

    fireEvent.click([...document.querySelectorAll('.reminder-item .item-actions > button')].at(-1))

    expect(overlayParent()).toBe(document.body)
  })
})
