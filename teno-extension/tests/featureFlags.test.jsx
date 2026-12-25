// The popup follows the same flags as the web app.
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import DashboardPage from '../src/pages/DashboardPage.jsx'
import LoginPage from '../src/pages/LoginPage.jsx'

vi.mock('../../teno-web/src/firebase', () => ({ auth: {}, db: {} }))
vi.mock('../src/firebase', () => ({ auth: {}, db: {} }))
vi.mock('../../teno-web/src/components/Timer', () => ({ default: () => null }))

const dbApi = {
  subscribeLabelsForSection: () => vi.fn(),
  subscribeLabelOrder: (_, cb) => { cb({ exists: () => false }); return vi.fn() },
  subscribeEntries: (_, cb) => { cb({ docs: [] }); return vi.fn() },
  subscribeReminders: (cb) => { cb({ docs: [] }); return vi.fn() },
  subscribePrompts: (cb) => { cb({ docs: [] }); return vi.fn() },
}
const show = (off = [], props = {}) => {
  const setActiveTab = vi.fn()
  render(<MemoryRouter><DashboardPage user={{ uid: 'u' }} dbApi={dbApi} activeTab={0} setActiveTab={setActiveTab} setTerminalVisible={vi.fn()} timerApi={{}} prompts={[]} isEnabled={(key) => !off.includes(key)} {...props} /></MemoryRouter>)
  return setActiveTab
}
const tabs = () => [...document.querySelectorAll('.top-nav button')].map((button) => button.textContent)
afterEach(cleanup)

describe('extension feature flags', () => {
  it('shows every tab and the terminal by default', () => {
    show()
    expect(tabs()).toEqual(['Links', 'Cart', 'Reminders', 'Prompts', 'Timer'])
    expect(document.querySelector('.terminal-reopen-bar')).not.toBeNull()
  })

  it('takes away the tabs and the terminal that are off', () => {
    show(['cart', 'timer', 'terminal'])
    expect(tabs()).toEqual(['Links', 'Reminders', 'Prompts'])
    expect(document.querySelector('.terminal-reopen-bar')).toBeNull()
  })

  it('goes back to the first tab when the open tab is switched off', () => {
    expect(show(['timer'], { activeTab: 4 })).toHaveBeenCalledWith(0)
  })

  it('hides the register link when new accounts are off', () => {
    render(<MemoryRouter><LoginPage canRegister={false} /></MemoryRouter>)
    expect(screen.queryByText('Need an account? Register')).toBeNull()
    expect(screen.getByRole('button', { name: 'Log in' })).not.toBeNull()
  })
})
