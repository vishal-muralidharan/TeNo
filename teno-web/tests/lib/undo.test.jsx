/**
 * undo.test.jsx
 *
 * The undo message: 8 seconds, one at a time, by button or keyboard, with errors shown.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import UndoMessage from '../../src/components/UndoMessage'
import { canRestore, deleteWithUndo, offerUndo } from '../../src/lib/undo'

const region = () => screen.getByRole('status')
const button = () => screen.queryByRole('button', { name: '[ undo ]' })
const offer = (props) => act(async () => { offerUndo(props) })
const click = () => act(async () => { fireEvent.click(button()) })
const undoKey = (target = document.body, props = {}) => act(async () => { fireEvent.keyDown(target, { key: 'z', ctrlKey: true, ...props }) })
const pass = (ms) => act(async () => { vi.advanceTimersByTime(ms) })

beforeEach(() => {
  vi.useFakeTimers()
  vi.spyOn(console, 'error').mockImplementation(() => {})
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('undo message', () => {
  it('is in a status region that exists before the message', async () => {
    render(<UndoMessage uid="u1" />)
    const before = region()
    expect(before.textContent).toBe('')
    await offer({ name: 'Invoices', restore: vi.fn() })
    expect(region()).toBe(before)
    expect(before).toHaveTextContent('deleted: Invoices')
  })

  it('lasts 8 seconds', async () => {
    render(<UndoMessage uid="u1" />)
    await offer({ name: 'a', restore: vi.fn() })
    await pass(7900)
    expect(button()).toBeInTheDocument()
    await pass(200)
    expect(region().textContent).toBe('')
  })

  it('restores once and says so', async () => {
    const restore = vi.fn(async () => {})
    render(<UndoMessage uid="u1" />)
    await offer({ count: 3, restore })
    expect(region()).toHaveTextContent('3 items deleted.')
    await click()
    expect(restore).toHaveBeenCalledTimes(1)
    expect(region()).toHaveTextContent('restored.')
    expect(button()).toBeNull()
  })

  it('a second delete replaces the first undo and starts its own 8 seconds', async () => {
    const [first, second] = [vi.fn(async () => {}), vi.fn(async () => {})]
    render(<UndoMessage uid="u1" />)
    await offer({ name: 'one', restore: first })
    await pass(5000)
    await offer({ name: 'two', restore: second })
    await pass(5000)
    expect(region()).toHaveTextContent('deleted: two')
    await click()
    expect(first).not.toHaveBeenCalled()
    expect(second).toHaveBeenCalledTimes(1)
  })

  it('keeps a newer undo when an older restore finishes', async () => {
    let finish
    render(<UndoMessage uid="u1" />)
    await offer({ name: 'one', restore: () => new Promise((resolve) => { finish = resolve }) })
    await click()
    await offer({ name: 'two', restore: vi.fn() })
    await act(async () => finish())
    expect(region()).toHaveTextContent('deleted: two')
  })

  it('works with Ctrl+Z and Cmd+Z, but not while typing or for redo', async () => {
    const restore = vi.fn(async () => {})
    render(<><input aria-label="field" /><UndoMessage uid="u1" /></>)
    await offer({ name: 'a', restore })
    await undoKey(screen.getByLabelText('field'))
    await undoKey(document.body, { shiftKey: true })
    await undoKey(document.body, { ctrlKey: false })
    expect(restore).not.toHaveBeenCalled()
    await undoKey()
    expect(restore).toHaveBeenCalledTimes(1)

    await offer({ name: 'b', restore })
    await undoKey(document.body, { ctrlKey: false, metaKey: true })
    expect(restore).toHaveBeenCalledTimes(2)
    await undoKey()
    expect(restore).toHaveBeenCalledTimes(2)
  })

  it('shows a failed undo and lets the user try again', async () => {
    const restore = vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValue()
    render(<UndoMessage uid="u1" />)
    await offer({ name: 'a', restore })
    await click()
    expect(region()).toHaveTextContent('could not undo, try again.')
    await click()
    expect(region()).toHaveTextContent('restored.')
  })

  it('has no button without a restore', async () => {
    render(<UndoMessage uid="u1" />)
    await offer({ name: 'theirs' })
    expect(region()).toHaveTextContent('deleted: theirs')
    expect(button()).toBeNull()
  })

  it('is gone after a change of account', async () => {
    const { rerender } = render(<UndoMessage uid="u1" />)
    await offer({ name: 'a', restore: vi.fn() })
    await act(async () => rerender(<UndoMessage uid="u2" />))
    expect(region().textContent).toBe('')
  })

  it('shows names as they are', async () => {
    render(<UndoMessage uid="u1" />)
    await offer({ name: "$& $' <b>", restore: vi.fn() })
    expect(region()).toHaveTextContent("deleted: $& $' <b>")
  })
})

describe('deleteWithUndo', () => {
  it('shows a failed delete, without an undo for one item', async () => {
    render(<UndoMessage uid="u1" />)
    let ok
    await act(async () => { ok = await deleteWithUndo({ name: 'a', remove: vi.fn().mockRejectedValue(new Error('denied')), restore: vi.fn() }) })
    expect(ok).toBe(false)
    expect(region()).toHaveTextContent('could not delete, try again.')
    expect(button()).toBeNull()
  })

  it('still offers undo when only some of several items could be deleted', async () => {
    render(<UndoMessage uid="u1" />)
    await act(async () => { await deleteWithUndo({ count: 2, remove: vi.fn().mockRejectedValue(new Error('denied')), restore: vi.fn() }) })
    expect(button()).toBeInTheDocument()
  })
})

it('only the owner may restore an item', () => {
  expect(canRestore({ id: 'a' }, 'u1')).toBe(true)
  expect(canRestore({ ownerId: 'u1' }, 'u1')).toBe(true)
  expect(canRestore({ ownerId: 'u2' }, 'u1')).toBe(false)
})
