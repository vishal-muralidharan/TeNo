// The add form says when a link is already saved. Keep in step with teno-web/tests/components/LinkStorer.duplicate.test.jsx.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import LinkStorer from '../src/components/LinkStorer.jsx'

vi.mock('../../teno-web/src/firebase', () => ({ auth: {}, db: {} }))
vi.mock('../src/firebase', () => ({ auth: {}, db: {} }))

const NICKNAME = 'Add Nickname'
const URL_FIELD = 'Enter URL'
const SAVE = 'Save'

const LINK = { domain: 'a.com', label: '', description: '', nickname: 'Docs', url: 'https://www.a.com/x/' }
const type = (placeholder, value) => fireEvent.change(screen.getByPlaceholderText(placeholder), { target: { value } })
const note = () => document.querySelector('.duplicate-note').textContent
let dbApi

beforeEach(() => {
  dbApi = {
    subscribeLabelsForSection: () => vi.fn(),
    subscribeLabelOrder: vi.fn((_, callback) => { callback({ exists: () => false }); return vi.fn() }),
    subscribeEntries: vi.fn((_, callback) => { callback({ docs: [{ id: 'l1', data: () => LINK }] }); return vi.fn() }),
    addEntry: vi.fn(async () => {}),
  }
  render(<LinkStorer user={{ uid: 'u1' }} dbApi={dbApi} />)
})
afterEach(cleanup)

describe('adding a link that is already saved', () => {
  it('warns, and still allows saving', async () => {
    expect(note()).toBe('')
    type(NICKNAME, 'Again')
    type(URL_FIELD, 'a.com/x')
    expect(note()).toBe('you already have this link: Docs')
    fireEvent.click(screen.getByRole('button', { name: SAVE }))
    await waitFor(() => expect(dbApi.addEntry).toHaveBeenCalledTimes(1))
    await waitFor(() => expect(note()).toBe(''))
  })

  it('stays quiet for another address or unfinished text', () => {
    type(URL_FIELD, 'a.com/y')
    expect(note()).toBe('')
    type(URL_FIELD, 'https://')
    expect(note()).toBe('')
  })
})
