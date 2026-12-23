import React from 'react'
import { describe, it, expect, vi } from 'vitest'
import { render } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'

vi.mock('../../src/components/Header', () => ({ default: () => null }))
vi.mock('../../src/components/Footer', () => ({ default: () => null }))
vi.mock('../../src/components/SEO', () => ({ default: () => null }))
vi.mock('../../src/api/user', () => ({ exportUserData: vi.fn() }))
vi.mock('../../src/ThemeContext', () => ({
  useTheme: () => ({ styleMode: 'minimal' }),
}))

import PrivacyPage from '../../src/pages/PrivacyPage'
import DPDPPage from '../../src/pages/DPDPPage'
import { POLICY_UPDATED } from '../../src/lib/legal'

const textOf = (element) => {
  const { container } = render(<MemoryRouter>{element}</MemoryRouter>)
  return container.textContent.replace(/\s+/g, ' ')
}

const storedItems = [/prompts/i, /cart items/i, /click counts/i, /theme preferences/i]

describe('PrivacyPage', () => {
  it('the policy mentions localStorage, Google Fonts and icon.horse', () => {
    const text = textOf(<PrivacyPage />)

    expect(text).toMatch(/localStorage/)
    expect(text).toMatch(/Google Fonts/)
    expect(text).toMatch(/icon\.horse/)
    expect(text).toMatch(/domain of each saved link/i)
    expect(text).toMatch(/Firebase Authentication/)
    expect(text).toMatch(/no cookies/i)
  })

  it('lists what is stored and who sees your name and email', () => {
    const text = textOf(<PrivacyPage />)

    storedItems.forEach((item) => expect(text).toMatch(item))
    expect(text).toMatch(/shared label[^.]*name and email/i)
  })

  it('shows the date from lib/legal', () => {
    const text = textOf(<PrivacyPage />)

    expect(POLICY_UPDATED).toBe('2026-12-23')
    expect(text).toContain(`Last Updated: ${POLICY_UPDATED}`)
    expect(text).not.toContain('September 20, 2026')
  })
})

describe('DPDPPage', () => {
  it('the DPDP page lists prompts and cart items', () => {
    const text = textOf(<DPDPPage />)

    storedItems.forEach((item) => expect(text).toMatch(item))
    expect(text).toMatch(/shared label[^.]*name and email/i)
  })

  it('no longer promises profile editing in Settings', () => {
    const text = textOf(<DPDPPage />)

    expect(text).not.toMatch(/update your profile in Settings/i)
    expect(text).toMatch(/change your password in Settings/i)
    expect(text).toMatch(/grievance officer/i)
  })
})
