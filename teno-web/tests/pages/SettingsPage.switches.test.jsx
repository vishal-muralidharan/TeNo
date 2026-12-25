import React from 'react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { DEFAULT_FEATURE_FLAGS } from '../../src/utils/featureFlags'
import { getUiConfig } from '../../src/utils/uiConfig'

const setTheme = vi.fn()
vi.mock('../../src/firebase', () => ({ auth: { currentUser: { uid: 'admin' } }, db: {} }))
vi.mock('../../src/ThemeContext', () => ({
  useTheme: () => ({ theme: 'system', styleMode: 'minimal', setTheme, setStyleMode: vi.fn() }),
}))
vi.mock('../../src/FeatureFlagContext', () => ({
  useFeatureFlags: () => ({ flags: DEFAULT_FEATURE_FLAGS, isEnabled: () => true }),
}))

import SettingsPage from '../../src/pages/SettingsPage'

const ui = getUiConfig('minimal')

beforeEach(() => {
  render(<MemoryRouter><SettingsPage user={{ uid: 'admin', email: 'a@example.com', displayName: 'A' }} onLogout={vi.fn()} /></MemoryRouter>)
})

describe('Settings switches', () => {
  it('marks the system theme and can choose it', () => {
    const button = screen.getByRole('button', { name: ui.settings.themeSystem })
    expect(button).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: ui.settings.themeDark })).toHaveAttribute('aria-pressed', 'false')
    fireEvent.click(button)
    expect(setTheme).toHaveBeenCalledWith('system')
  })

  it('has no admin switches, they are on the admin page', () => {
    expect(screen.queryByText('Feature Flags')).toBeNull()
    expect(screen.queryByText('new_db_schema')).toBeNull()
  })
})
