// A failed write must be said out loud and leave the form usable, as in the web app.
import { describe, it, expect, vi, afterEach } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import LinkStorer from '../src/components/LinkStorer.jsx'
import Reminders from '../src/components/Reminders.jsx'

vi.mock('../src/firebase', () => ({ auth: {}, db: {} }))

const user = { uid: 'u' }
const link = { domain: 'a.com', label: '', description: '', nickname: 'A', url: 'https://a.com' }
const snapshot = (items) => ({ docs: items.map((item, i) => ({ id: `id${i}`, data: () => item })) })

const linkApi = (items = []) => ({
  subscribeLabelsForSection: () => vi.fn(),
  subscribeLabelOrder: vi.fn((_, cb) => {
    cb({ exists: () => false })
    return vi.fn()
  }),
  subscribeEntries: vi.fn((_, cb) => {
    cb(snapshot(items))
    return vi.fn()
  }),
  addEntry: vi.fn().mockRejectedValue(new Error('denied')),
  updateEntry: vi.fn().mockRejectedValue(new Error('denied')),
})

const type = (placeholder, value) =>
  fireEvent.change(screen.getByPlaceholderText(placeholder), { target: { value } })

describe('extension save errors', () => {
  afterEach(cleanup)

  it('keeps a new link in the form and lets the user try again', async () => {
    render(<LinkStorer user={user} dbApi={linkApi()} />)

    type('Add Nickname', 'Docs')
    type('Enter URL', 'example.com')
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))

    expect((await screen.findByRole('alert')).textContent).toContain('could not save')
    expect(screen.getByPlaceholderText('Add Nickname').value).toBe('Docs')
    await waitFor(() => expect(screen.getByRole('button', { name: 'Save' }).disabled).toBe(false))
  })

  it('says so when a label rename fails and keeps the typed name', async () => {
    const { container } = render(<LinkStorer user={user} dbApi={linkApi([{ ...link, label: 'work' }])} />)
    fireEvent.click(screen.getByTitle(/rename/i))
    const input = [...container.querySelectorAll('input')].find((field) => field.value === 'work')
    fireEvent.change(input, { target: { value: 'home' } })
    fireEvent.keyDown(input, { key: 'Enter' })
    expect((await screen.findByRole('alert')).textContent).toContain('could not save')
    expect(input.value).toBe('home')
  })

  it('says so when a favourite or a reorder fails', async () => {
    render(<LinkStorer user={user} dbApi={linkApi([link, { ...link, nickname: 'B' }])} />)
    fireEvent.click(document.querySelector('.lucide-star').closest('button'))
    expect((await screen.findByRole('alert')).textContent).toContain('could not save')
    fireEvent.click(document.querySelector('.lucide-chevron-down').closest('button'))
    await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('could not reorder'))
  })

  it('says so when a reminder cannot be moved', async () => {
    const items = ['Call', 'Pay'].map((text, i) => ({ text, label: '', createdAt: { toMillis: () => 1000 - i } }))
    render(<Reminders user={user} dbApi={{
      subscribeLabelsForSection: () => vi.fn(),
      subscribeReminders: (cb) => { cb(snapshot(items)); return vi.fn() },
      updateReminder: vi.fn().mockRejectedValue(new Error('denied')),
    }} />)
    fireEvent.click(document.querySelector('.lucide-chevron-down').closest('button'))
    expect((await screen.findByRole('alert')).textContent).toContain('could not save')
  })

  it('saves the alternate URL from the add form', async () => {
    const dbApi = { ...linkApi(), addEntry: vi.fn().mockResolvedValue() }
    render(<LinkStorer user={user} dbApi={dbApi} />)
    type('Add Nickname', 'Docs')
    type('Enter URL', 'example.com')
    type('Alternate URL (optional)', 'other.com')
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(dbApi.addEntry).toHaveBeenCalled())
    expect(JSON.stringify(dbApi.addEntry.mock.calls[0])).toContain('https://other.com')
  })

  it('keeps the edit dialog open when an edit fails', async () => {
    render(<LinkStorer user={user} dbApi={linkApi([link])} />)

    fireEvent.click(document.querySelector('.menu-wrapper button'))
    fireEvent.click(screen.getByRole('button', { name: /edit/i }))
    fireEvent.submit(document.querySelector('.custom-modal form'))

    expect((await screen.findByRole('alert')).textContent).toContain('could not save')
    expect(document.querySelector('.custom-modal')).not.toBeNull()
  })

  it('opens the next edit dialog without the old error', async () => {
    render(<LinkStorer user={user} dbApi={linkApi([link])} />)
    const openEdit = () => {
      fireEvent.click(document.querySelector('.menu-wrapper button'))
      fireEvent.click(screen.getByRole('button', { name: /edit/i }))
    }

    openEdit()
    fireEvent.submit(document.querySelector('.custom-modal form'))
    await screen.findByRole('alert')
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    openEdit()

    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('keeps a new reminder in the form when it cannot be saved', async () => {
    const dbApi = {
      subscribeLabelsForSection: () => vi.fn(),
      subscribeReminders: vi.fn((cb) => {
        cb(snapshot([]))
        return vi.fn()
      }),
      addReminder: vi.fn().mockRejectedValue(new Error('denied')),
    }
    render(<Reminders user={user} dbApi={dbApi} />)

    type('Add new reminder here', 'Call')
    fireEvent.click(screen.getByRole('button', { name: 'Add' }))

    expect((await screen.findByRole('alert')).textContent).toContain('could not save')
    expect(screen.getByPlaceholderText('Add new reminder here').value).toBe('Call')
  })
})
