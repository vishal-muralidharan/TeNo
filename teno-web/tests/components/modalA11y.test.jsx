import React, { StrictMode } from 'react'
import { render, screen, fireEvent, cleanup } from '@testing-library/react'
import { describe, it, expect, vi, afterEach } from 'vitest'
import ConfirmModal from '../../src/components/ConfirmModal'
import ShareModal from '../../src/components/ShareModal'
import TermsAgreementModal from '../../src/components/TermsAgreementModal'

vi.mock('../../src/ThemeContext', () => ({
  useTheme: () => ({ styleMode: 'minimal' }),
}))

vi.mock('../../src/firebase', () => ({
  auth: { currentUser: { uid: 'alice', getIdToken: vi.fn().mockResolvedValue('tok') } },
  db: {},
}))

const extraNodes = []

afterEach(() => {
  cleanup()
  extraNodes.splice(0).forEach((node) => node.remove())
})

const label = {
  id: 'label-1',
  name: 'Recipes',
  type: 'prompts',
  members: {
    alice: { role: 'owner', name: 'Alice', email: 'a@example.com' },
    bob: { role: 'viewer', name: 'Bob', email: 'b@example.com' },
  },
}

const confirm = (onCancel) => (
  <ConfirmModal message="delete this link?" onConfirm={vi.fn()} onCancel={onCancel} />
)
const share = (onClose) => (
  <ShareModal label={label} currentUser={{ uid: 'alice' }} onClose={onClose} dbApi={{ updateLabel: vi.fn() }} />
)
const terms = (onClose) => <TermsAgreementModal user={{ uid: 'alice' }} onClose={onClose} />

const modals = [
  ['ConfirmModal', confirm, /delete this link\?/i],
  ['ShareModal', share, /recipes/i],
  ['TermsAgreementModal', terms, /updated legal terms/i],
]

const pressEscape = () => fireEvent.keyDown(document.activeElement, { key: 'Escape' })

const focusedOpener = () => {
  const opener = document.createElement('button')
  document.body.appendChild(opener)
  extraNodes.push(opener)
  opener.focus()
  return opener
}

describe('modal dialog semantics and keyboard handling', () => {
  it.each(modals)('%s has role dialog, aria-modal and an accessible name', (_name, element, accessibleName) => {
    render(element(vi.fn()))

    const dialog = screen.getByRole('dialog', { name: accessibleName })
    expect(dialog).toHaveAttribute('aria-modal', 'true')
    expect(dialog).toContainElement(document.activeElement)
  })

  it.each([
    ['ConfirmModal', confirm],
    ['ShareModal', share],
  ])('Escape calls the close callback of %s', (_name, element) => {
    const close = vi.fn()
    render(element(close))

    pressEscape()

    expect(close).toHaveBeenCalledTimes(1)
  })

  it('Escape does not close TermsAgreementModal', () => {
    const close = vi.fn()
    render(terms(close))

    pressEscape()

    expect(close).not.toHaveBeenCalled()
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })

  it('Escape closes ShareModal while the remove confirmation is open', () => {
    const close = vi.fn()
    render(share(close))
    fireEvent.click(screen.getByTitle(/remove|kick/i))

    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' })

    expect(close).toHaveBeenCalledTimes(1)
  })

  it.each(modals)('focus returns to the opener when %s unmounts', (_name, element) => {
    const opener = focusedOpener()

    const { unmount } = render(<StrictMode>{element(vi.fn())}</StrictMode>)
    expect(document.activeElement).not.toBe(opener)
    unmount()

    expect(document.activeElement).toBe(opener)
  })

  it('a new callback on re-render keeps the focus and is the one Escape calls', () => {
    const first = vi.fn()
    const second = vi.fn()
    const { rerender } = render(confirm(first))
    const cancel = screen.getAllByRole('button')[0]
    cancel.focus()

    rerender(confirm(second))

    expect(document.activeElement).toBe(cancel)
    pressEscape()
    expect(second).toHaveBeenCalledTimes(1)
    expect(first).not.toHaveBeenCalled()
  })

  it('the listener is removed when the modal unmounts', () => {
    const close = vi.fn()
    const { unmount } = render(confirm(close))
    unmount()

    fireEvent.keyDown(document.body, { key: 'Escape' })

    expect(close).not.toHaveBeenCalled()
  })
})
