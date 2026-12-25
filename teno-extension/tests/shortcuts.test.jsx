// Browser shortcuts such as Cmd+S must not also act in the popup.
import { describe, it, expect, vi, afterEach } from 'vitest'
import { cleanup, fireEvent, render } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import DashboardPage from '../src/pages/DashboardPage.jsx'
import LinkStorer from '../src/components/LinkStorer.jsx'

vi.mock('../../teno-web/src/firebase', () => ({ auth: {}, db: {} }))
vi.mock('../src/firebase', () => ({ auth: {}, db: {} }))
vi.mock('../../teno-web/src/components/Timer', () => ({ default: () => null }))
vi.mock('../../teno-web/src/components/Terminal', () => ({ default: () => null }))

const link = { domain: 'a.com', label: '', description: '', nickname: 'A', url: 'https://a.com' }
const dbApi = {
  subscribeLabelsForSection: () => vi.fn(),
  subscribeLabelOrder: (_, cb) => { cb({ exists: () => false }); return vi.fn() },
  subscribeEntries: (_, cb) => { cb({ docs: [{ id: 'l1', data: () => link }] }); return vi.fn() },
  subscribeReminders: (cb) => { cb({ docs: [] }); return vi.fn() },
  subscribePrompts: (cb) => { cb({ docs: [] }); return vi.fn() },
}
const MODIFIERS = ['metaKey', 'ctrlKey', 'altKey']
afterEach(() => { cleanup(); vi.restoreAllMocks() })

describe('extension shortcuts', () => {
  it('s changes the tab, but not with Cmd, Ctrl or Alt', () => {
    const setActiveTab = vi.fn()
    render(<MemoryRouter><DashboardPage user={{ uid: 'u' }} dbApi={dbApi} activeTab={0} setActiveTab={setActiveTab} setTerminalVisible={vi.fn()} timerApi={{}} prompts={[]} /></MemoryRouter>)
    for (const key of MODIFIERS) fireEvent.keyDown(document.body, { key: 's', [key]: true })
    expect(setActiveTab).not.toHaveBeenCalled()
    fireEvent.keyDown(document.body, { key: 's' })
    expect(setActiveTab).toHaveBeenCalledWith(1)
  })

  it('a number opens a link, but not with Cmd, Ctrl or Alt', () => {
    const open = vi.spyOn(window, 'open').mockImplementation(() => null)
    render(<LinkStorer user={{ uid: 'u' }} dbApi={dbApi} isActive />)
    for (const key of MODIFIERS) fireEvent.keyDown(document.body, { key: '1', [key]: true })
    expect(open).not.toHaveBeenCalled()
    fireEvent.keyDown(document.body, { key: '1' })
    expect(open).toHaveBeenCalledTimes(1)
  })
})
