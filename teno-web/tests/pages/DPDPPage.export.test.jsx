import React from 'react'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'

vi.mock('../../src/components/Header', () => ({ default: () => null }))
vi.mock('../../src/components/Footer', () => ({ default: () => null }))
vi.mock('../../src/components/SEO', () => ({ default: () => null }))
vi.mock('../../src/api/user', () => ({ exportUserData: vi.fn() }))
vi.mock('../../src/ThemeContext', () => ({ useTheme: () => ({ styleMode: 'minimal' }) }))

import DPDPPage from '../../src/pages/DPDPPage'
import { exportUserData } from '../../src/api/user'

const startExport = () => {
  render(<MemoryRouter><DPDPPage /></MemoryRouter>)
  fireEvent.click(screen.getByRole('button', { name: /download my data/i }))
}

beforeEach(() => {
  URL.createObjectURL = vi.fn(() => 'blob:x')
  URL.revokeObjectURL = vi.fn()
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

afterEach(() => vi.restoreAllMocks())

describe('DPDPPage data export', () => {
  it('says on the page that the export worked', async () => {
    vi.mocked(exportUserData).mockResolvedValue({})

    startExport()

    expect(await screen.findByRole('status')).toHaveTextContent('Data exported successfully.')
  })

  it('says on the page that the export failed', async () => {
    vi.mocked(exportUserData).mockRejectedValue(new Error('offline'))

    startExport()

    expect(await screen.findByRole('alert')).toHaveTextContent('Failed to export data')
  })
})
