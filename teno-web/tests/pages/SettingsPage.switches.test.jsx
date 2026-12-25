import React from 'react'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { DEFAULT_FEATURE_FLAGS } from '../../src/utils/featureFlags'
import { getUiConfig } from '../../src/utils/uiConfig'

const setFlag = vi.fn()
const setTheme = vi.fn()
vi.mock('../../src/firebase', () => ({ auth: { currentUser: { uid: 'admin' } }, db: {} }))
vi.mock('../../src/ThemeContext', () => ({
  useTheme: () => ({ theme: 'system', styleMode: 'minimal', setTheme, setStyleMode: vi.fn() }),
}))
vi.mock('../../src/FeatureFlagContext', () => ({
  useFeatureFlags: () => ({ flags: DEFAULT_FEATURE_FLAGS, isEnabled: () => true, setFlag }),
}))

import SettingsPage from '../../src/pages/SettingsPage'

const ui = getUiConfig('minimal')
const row = () => screen.getByText(ui.schemaSwitch.label).parentElement.parentElement

beforeEach(() => {
  vi.stubEnv('VITE_ADMIN_UID', 'admin')
  setFlag.mockClear()
  render(<MemoryRouter><SettingsPage user={{ uid: 'admin', email: 'a@example.com', displayName: 'A' }} onLogout={vi.fn()} /></MemoryRouter>)
})
afterEach(() => vi.unstubAllEnvs())

describe('Settings switches', () => {
  it('marks the system theme and can choose it', () => {
    const button = screen.getByRole('button', { name: ui.settings.themeSystem })
    expect(button).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: ui.settings.themeDark })).toHaveAttribute('aria-pressed', 'false')
    fireEvent.click(button)
    expect(setTheme).toHaveBeenCalledWith('system')
  })

  it('asks before it switches the database layout', () => {
    fireEvent.click(row().querySelector('button'))
    expect(setFlag).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: ui.schemaSwitch.cancel }))
    expect(setFlag).not.toHaveBeenCalled()
    fireEvent.click(row().querySelector('button'))
    fireEvent.click(screen.getByRole('button', { name: ui.schemaSwitch.confirm }))
    expect(setFlag).toHaveBeenCalledWith('new_db_schema', true)
  })
})
