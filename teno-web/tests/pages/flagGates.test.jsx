// What people see when a flag is off.
import React from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'

const off = vi.hoisted(() => new Set())
vi.mock('../../src/FeatureFlagContext', () => ({ useFeatureFlags: () => ({ flags: {}, isEnabled: (key) => !off.has(key) }) }))
vi.mock('../../src/ThemeContext', () => ({
  useTheme: () => ({ theme: 'dark', styleMode: 'minimal', setTheme: vi.fn(), setStyleMode: vi.fn() }),
}))

import LinkStorer from '../../src/components/LinkStorer'
import DashboardPage from '../../src/pages/DashboardPage'
import LoginPage from '../../src/pages/LoginPage'
import SettingsPage from '../../src/pages/SettingsPage'

const link = { url: 'https://a.com', nickname: 'A', label: 'work', ownerId: 'u1' }
const dbApi = {
  subscribeEntries: (_, cb) => { cb({ docs: [{ id: 'l1', data: () => link }] }); return vi.fn() },
  subscribeLabelOrder: (_, cb) => { cb({ exists: () => false }); return vi.fn() },
  subscribeLabelsForSection: (_, cb) => { cb({ docs: [] }); return vi.fn() },
  subscribeReminders: (cb) => { cb({ docs: [] }); return vi.fn() },
  subscribePrompts: (cb) => { cb({ docs: [] }); return vi.fn() },
}
const user = { uid: 'u1', email: 'a@example.com' }
const show = (page) => render(<MemoryRouter>{page}</MemoryRouter>)
beforeEach(() => off.clear())

describe('flag gates', () => {
  it('signup: hides the register link and keeps the login form', () => {
    const { unmount } = show(<LoginPage />)
    expect(screen.getByText('Need an account? Register')).toBeInTheDocument()
    unmount()
    off.add('signup')
    show(<LoginPage />)
    expect(screen.queryByText('Need an account? Register')).toBeNull()
    expect(screen.getByRole('button', { name: 'Log in' })).toBeInTheDocument()
  })

  it('shared: hides the share button and keeps the links', () => {
    const { container, unmount } = show(<LinkStorer user={user} dbApi={dbApi} />)
    expect(container.querySelector('.share-trigger')).not.toBeNull()
    unmount()
    off.add('shared')
    const { container: after } = show(<LinkStorer user={user} dbApi={dbApi} />)
    expect(after.querySelector('.share-trigger')).toBeNull()
    expect(screen.getAllByText('A').length).toBeGreaterThan(0)
  })

  it('importData: hides the import and keeps sign out and account deletion', () => {
    off.add('importData')
    show(<SettingsPage user={user} dbApi={dbApi} onLogout={vi.fn()} />)
    expect(document.querySelector('input[type="file"]')).toBeNull()
    expect(screen.getByRole('button', { name: 'Delete Account' })).toBeInTheDocument()
  })

  it('goes back to the first tab when the open tab is switched off', () => {
    const setActiveTab = vi.fn()
    off.add('timer')
    show(<DashboardPage user={user} dbApi={dbApi} activeTab={4} setActiveTab={setActiveTab} setTerminalVisible={vi.fn()} timerApi={{}} />)
    expect(setActiveTab).toHaveBeenCalledWith(0)
  })
})
