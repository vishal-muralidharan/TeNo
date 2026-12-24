import React from 'react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'

const contacts = vi.hoisted(() => ({}))

vi.mock('../../src/lib/legal', () => ({ POLICY_UPDATED: '2026-12-23', LEGAL_CONTACTS: contacts }))
vi.mock('../../src/components/Header', () => ({ default: () => null }))
vi.mock('../../src/components/Footer', () => ({ default: () => null }))
vi.mock('../../src/components/SEO', () => ({ default: () => null }))
vi.mock('../../src/api/user', () => ({ exportUserData: vi.fn() }))
vi.mock('../../src/ThemeContext', () => ({ useTheme: () => ({ styleMode: 'minimal' }) }))

import PrivacyPage from '../../src/pages/PrivacyPage'
import DPDPPage from '../../src/pages/DPDPPage'
import TermsAndConditionsPage from '../../src/pages/TermsAndConditionsPage'

const filled = {
  grievanceOfficerName: 'Test Officer',
  grievanceOfficerDesignation: 'Test Designation',
  grievanceOfficerEmail: 'officer@example.test',
  privacyEmail: 'privacy@example.test',
  jurisdiction: 'Testland',
}

const page = (element) => render(<MemoryRouter>{element}</MemoryRouter>).container
const mailtos = (container) => [...container.querySelectorAll('a[href^="mailto:"]')].map((a) => a.getAttribute('href'))

describe('legal contacts', () => {
  beforeEach(() => {
    Object.keys(contacts).forEach((key) => delete contacts[key])
  })

  it.each([
    ['privacy', <PrivacyPage />, ['mailto:privacy@example.test'], 'privacy@example.test'],
    ['DPDP', <DPDPPage />, ['mailto:officer@example.test'], 'Test Officer'],
    ['terms', <TermsAndConditionsPage />, [], 'laws of Testland'],
  ])('the %s page shows the supplied values', (name, element, links, text) => {
    Object.assign(contacts, filled)

    const container = page(element)

    expect(container.textContent).toContain(text)
    expect(container.textContent).not.toContain('TODO')
    expect(mailtos(container)).toEqual(links)
  })

  it.each([
    ['privacy', <PrivacyPage />],
    ['DPDP', <DPDPPage />],
    ['terms', <TermsAndConditionsPage />],
  ])('the %s page shows a placeholder and no mail link while a value is missing', (name, element) => {
    const container = page(element)

    expect(container.textContent).toContain('[TODO:')
    expect(mailtos(container)).toEqual([])
  })
})
