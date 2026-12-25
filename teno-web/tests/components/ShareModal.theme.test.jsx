/**
 * components/ShareModal.theme.test.jsx
 *
 * The share window follows the theme rules: in minimal, no icons, no round shapes, bracketed text buttons.
 */

import React from 'react'
import { render, screen } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import ShareModal from '../../src/components/ShareModal'

const theme = vi.hoisted(() => ({ styleMode: 'minimal' }))

vi.mock('../../src/ThemeContext', () => ({
  useTheme: () => ({ styleMode: theme.styleMode }),
}))

vi.mock('../../src/firebase', () => ({
  auth: { currentUser: { uid: 'alice', getIdToken: vi.fn() } },
  db: {},
}))

const label = {
  id: 'label-1',
  name: 'Prompts',
  type: 'prompts',
  isShared: true,
  inviteToken: 'A'.repeat(22),
  members: {
    alice: { role: 'owner', name: 'Alice', email: 'a@example.com' },
    bob: { role: 'editor', name: 'Bob', email: 'b@example.com' },
  },
}

const open = () => {
  render(<ShareModal label={label} currentUser={{ uid: 'alice' }} onClose={vi.fn()} dbApi={{ updateLabel: vi.fn() }} />)
  return screen.getByRole('dialog')
}

const radii = (root) => [...root.querySelectorAll('*')].map((node) => node.style.borderRadius).filter(Boolean)

describe('ShareModal in the minimal theme', () => {
  beforeEach(() => {
    theme.styleMode = 'minimal'
  })

  it('has no icons', () => {
    expect(open().querySelectorAll('svg')).toHaveLength(0)
  })

  it('shows the invite link in its real case, because the code is case-sensitive', () => {
    open()
    expect(screen.getByText(new RegExp('/join/A{22}$')).style.textTransform).toBe('none')
  })

  it('has no round shapes', () => {
    expect(radii(open()).filter((value) => !/^0(px)?$/.test(value))).toEqual([])
  })

  it('uses bracketed text for its controls, with one close button', () => {
    open()
    expect(screen.getAllByRole('button', { name: '[ close ]' })).toHaveLength(1)
    expect(screen.getByRole('button', { name: '[ remove ]' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '[ copy ]' })).toBeInTheDocument()
    expect(screen.getByTitle('disable sharing')).toBeInTheDocument()
  })
})

describe('ShareModal in the modern theme', () => {
  beforeEach(() => {
    theme.styleMode = 'modern'
  })

  it('keeps its icons and round shapes', () => {
    const dialog = open()
    expect(dialog.querySelectorAll('svg').length).toBeGreaterThanOrEqual(5)
    expect(radii(dialog)).toContain('50%')
    expect(screen.getByTitle('Disable sharing')).toBeInTheDocument()
    expect(screen.getByTitle('Remove')).toBeInTheDocument()
  })
})
