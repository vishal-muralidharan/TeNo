import React from 'react'
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import LinkStorer from '../../src/components/LinkStorer'
import Reminders from '../../src/components/Reminders'
import ShareModal from '../../src/components/ShareModal'
import PromptsTab from '../../src/components/PromptsTab'
import { getUiConfig } from '../../src/utils/uiConfig'

vi.mock('../../src/ThemeContext', () => ({
  useTheme: () => ({ styleMode: 'minimal' }),
}))

vi.mock('../../src/firebase', () => ({
  auth: { currentUser: { uid: 'alice', getIdToken: vi.fn().mockResolvedValue('tok') } },
  db: {},
}))

const ui = getUiConfig('minimal')
const user = { uid: 'alice', displayName: 'Alice', email: 'a@example.com' }
const denied = () => vi.fn().mockRejectedValue(new Error('permission-denied'))
const snapshot = (items) => ({ docs: items.map((item) => ({ id: item.id, data: () => item })) })

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

const linkApi = (links, overrides) => ({
  subscribeEntries: vi.fn((_name, cb) => { cb(snapshot(links)); return vi.fn() }),
  subscribeLabelOrder: vi.fn((_name, cb) => { cb({ exists: () => false }); return vi.fn() }),
  subscribeLabelsForSection: vi.fn((_type, cb) => { cb(snapshot([])); return vi.fn() }),
  ...overrides,
})

const renderLinks = (dbApi) =>
  render(<LinkStorer collectionName="saved_links" title="Saved Links" user={user} dbApi={dbApi} />)

const type = (element, value) => fireEvent.change(element, { target: { value } })

describe('a failed write shows an error', () => {
  it('LinkStorer add form shows an error and re-enables the button when addEntry rejects', async () => {
    const dbApi = linkApi([], { addEntry: denied() })
    renderLinks(dbApi)
    const nickname = screen.getByPlaceholderText('Add Nickname')
    const url = screen.getByPlaceholderText('Enter URL')
    type(nickname, 'bowl')
    type(url, 'example.com')
    const button = nickname.closest('form').querySelector('button[type="submit"]')

    fireEvent.click(button)

    expect(await screen.findByRole('alert')).toHaveTextContent('could not save, try again.')
    expect(button).not.toBeDisabled()
    expect(nickname).toHaveValue('bowl')
    expect(url).toHaveValue('example.com')
  })

  it('LinkStorer edit modal stays open with an error when updateEntry rejects', async () => {
    const link = { id: 'l1', nickname: 'Bowl', url: 'https://example.com', domain: 'example.com', label: '', description: '', isFavorite: false, createdAt: null }
    const dbApi = linkApi([link], { updateEntry: denied() })
    renderLinks(dbApi)
    fireEvent.click(document.querySelector('.menu-wrapper .icon-btn'))
    fireEvent.click(screen.getByRole('button', { name: /Edit/i }))

    fireEvent.click(document.querySelector('.custom-modal button.btn-primary'))

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('could not save, try again.')
    expect(document.querySelector('.custom-modal')).toContainElement(alert)

    // Closing and reopening the modal starts clean.
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    fireEvent.click(document.querySelector('.menu-wrapper .icon-btn'))
    fireEvent.click(screen.getByRole('button', { name: /Edit/i }))
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  const LINKS = ['Bowl', 'Cup'].map((nickname, i) => ({ id: `l${i}`, nickname, url: `https://${nickname}.com`, domain: `${nickname}.com`, label: 'kitchen', description: '', isFavorite: false, createdAt: null, sortKey: i }))

  it('a failed label rename shows an error and keeps the typed name', async () => {
    const dbApi = linkApi(LINKS, { updateEntry: denied() })
    const { container } = renderLinks(dbApi)
    fireEvent.click(screen.getByTitle(/rename/i))
    const input = [...container.querySelectorAll('input')].find((field) => field.value === 'kitchen')
    type(input, 'garden')
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(await screen.findByRole('alert')).toHaveTextContent('could not save, try again.')
    expect(input).toHaveValue('garden')
  })

  it('a failed favourite or reorder of links shows an error', async () => {
    renderLinks(linkApi(LINKS, { updateEntry: denied() }))
    fireEvent.click(document.querySelector('.lucide-star').closest('button'))
    expect(await screen.findByRole('alert')).toHaveTextContent('could not save, try again.')
    fireEvent.click(document.querySelector('.item-actions .lucide-chevron-down').closest('button'))
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('could not reorder, try again.'))
  })

  it('a failed reorder of reminders shows an error', async () => {
    const reminders = ['Call', 'Pay'].map((text, i) => ({ id: `r${i}`, text, label: '', createdAt: { toMillis: () => 1000 - i } }))
    render(<Reminders user={user} dbApi={{
      subscribeReminders: (cb) => { cb(snapshot(reminders)); return vi.fn() },
      subscribeLabelsForSection: (_type, cb) => { cb(snapshot([])); return vi.fn() },
      updateReminder: denied(),
    }} />)
    fireEvent.click(document.querySelector('.item-actions .lucide-chevron-down').closest('button'))
    expect(await screen.findByRole('alert')).toHaveTextContent('could not save, try again.')
  })

  it('number keys with Cmd, Ctrl or Alt open nothing', () => {
    const open = vi.spyOn(window, 'open').mockImplementation(() => null)
    render(<LinkStorer collectionName="saved_links" title="Saved Links" user={user} dbApi={linkApi(LINKS)} isActive />)
    for (const key of ['metaKey', 'ctrlKey', 'altKey']) fireEvent.keyDown(window.document.body, { key: '1', [key]: true })
    expect(open).not.toHaveBeenCalled()
    fireEvent.keyDown(window.document.body, { key: '1' })
    expect(open).toHaveBeenCalledTimes(1)
  })

  it('the add form saves an alternate URL', async () => {
    const dbApi = linkApi([], { addEntry: vi.fn().mockResolvedValue() })
    renderLinks(dbApi)
    type(screen.getByPlaceholderText('Add Nickname'), 'bowl')
    type(screen.getByPlaceholderText('Enter URL'), 'example.com')
    type(screen.getByPlaceholderText('Alternate URL (optional)'), 'https://other.com')
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(dbApi.addEntry).toHaveBeenCalled())
    expect(JSON.stringify(dbApi.addEntry.mock.calls[0])).toContain('other.com')
  })

  it('Reminders add form does the same for addReminder', async () => {
    const dbApi = {
      subscribeReminders: vi.fn((cb) => { cb(snapshot([])); return vi.fn() }),
      subscribeLabelsForSection: vi.fn((_type, cb) => { cb(snapshot([])); return vi.fn() }),
      addReminder: denied(),
    }
    render(<Reminders user={user} dbApi={dbApi} />)
    const input = screen.getByPlaceholderText('Add new reminder here')
    type(input, 'water the plants')
    const button = input.closest('form').querySelector('button[type="submit"]')

    fireEvent.click(button)

    expect(await screen.findByRole('alert')).toHaveTextContent('could not save, try again.')
    expect(button).not.toBeDisabled()
    expect(input).toHaveValue('water the plants')
  })

  it('ShareModal shows an error when updateLabel rejects', async () => {
    const label = {
      id: 'label-1',
      name: 'Prompts',
      type: 'prompts',
      isShared: false,
      inviteToken: null,
      members: {
        alice: { role: 'owner', name: 'Alice', email: 'a@example.com' },
        bob: { role: 'viewer', name: 'Bob', email: 'b@example.com' },
      },
    }
    const dbApi = { updateLabel: denied(), setInviteToken: vi.fn().mockResolvedValue() }
    render(<ShareModal label={label} currentUser={{ uid: 'alice' }} onClose={vi.fn()} dbApi={dbApi} />)

    fireEvent.click(screen.getByTitle('enable sharing'))

    expect(await screen.findByRole('alert')).toHaveTextContent('could not update sharing, try again.')
    expect(screen.getByTitle('enable sharing')).not.toBeDisabled()

    // A later success clears the message.
    dbApi.updateLabel.mockResolvedValueOnce()
    fireEvent.click(screen.getByTitle('enable sharing'))
    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument())

    // A role change that fails shows it again.
    fireEvent.click(screen.getByRole('button', { name: ui.share.roles.viewer }))
    fireEvent.click(screen.getByRole('button', { name: ui.share.roles.editor }))
    expect(await screen.findByRole('alert')).toHaveTextContent('could not update sharing, try again.')
  })

  it('PromptsTab shows a toast when deletePrompt rejects', async () => {
    const prompt = { id: 'p-1', title: 'Refactor', content: 'text', label: '', createdAt: { toMillis: () => 1 } }
    const dbApi = {
      subscribePrompts: vi.fn((cb) => { cb(snapshot([prompt])); return vi.fn() }),
      subscribeLabelsForSection: vi.fn((_type, cb) => { cb(snapshot([])); return vi.fn() }),
      deletePrompt: denied(),
    }
    render(<PromptsTab user={user} dbApi={dbApi} />)

    fireEvent.click(screen.getByRole('button', { name: ui.prompts.delete }))
    fireEvent.click(screen.getByRole('button', { name: ui.confirm.deleteItem.confirm }))

    expect(await screen.findByText('error: failed to delete prompt')).toBeInTheDocument()
  })
})
