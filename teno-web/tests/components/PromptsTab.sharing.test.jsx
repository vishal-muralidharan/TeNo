import React from 'react'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import PromptsTab from '../../src/components/PromptsTab'
import { useTheme } from '../../src/ThemeContext'

vi.mock('../../src/ThemeContext', () => ({ useTheme: vi.fn() }))

vi.mock('../../src/components/ShareModal', () => ({
  default: ({ label, beforeEnable }) => (
    <div data-testid="mock-share-modal">
      <span>members: {label.memberUids.join(',')}</span>
      <button onClick={() => beforeEnable(label)}>mock enable</button>
    </div>
  ),
}))

const user = { uid: 'ann', displayName: 'Ann', email: 'ann@example.com' }

const teamLabel = {
  id: 'L-team', name: 'team', ownerId: 'ann', type: 'prompts', isShared: true,
  memberUids: ['ann', 'bob'],
  members: { ann: { role: 'owner' }, bob: { role: 'editor' } },
}

const attached = {
  id: 'p-in', title: 'Attached', content: 'text', label: 'team', labelId: 'L-team', ownerId: 'ann',
}
const older = {
  id: 'p-old', title: 'Older', content: 'old text', label: 'team', labelId: 'default_ann', ownerId: 'ann',
}
const theirs = { ...attached, id: 'p-bob', title: 'From Bob', ownerId: 'bob' }

const snapshot = (items) => ({ docs: items.map(({ id, ...data }) => ({ id, data: () => data })) })

let dbApi
let emitLabels

function renderTab(prompts) {
  dbApi = {
    subscribePrompts: vi.fn((cb) => {
      cb(snapshot(prompts))
      return () => {}
    }),
    subscribeLabelsForSection: vi.fn((type, cb) => {
      emitLabels = (labels) => cb(snapshot(labels))
      emitLabels([teamLabel])
      return () => {}
    }),
    updatePrompt: vi.fn().mockResolvedValue(),
    movePrompt: vi.fn().mockResolvedValue(),
  }
  return render(<PromptsTab user={user} dbApi={dbApi} />)
}

const openEditor = () => fireEvent.click(screen.getByRole('button', { name: 'Edit' }))

function editLabel(label) {
  openEditor()
  fireEvent.change(document.getElementById('prompt-label'), { target: { value: label } })
  fireEvent.click(screen.getByRole('button', { name: /update current/i }))
}

beforeEach(() => {
  vi.mocked(useTheme).mockReturnValue({ styleMode: 'modern' })
})

describe('PromptsTab sharing', () => {
  it('moves a prompt out of the shared label when its label changes', async () => {
    renderTab([attached])

    editLabel('private')

    await waitFor(() => expect(dbApi.movePrompt).toHaveBeenCalled())
    const [id, to, changes] = dbApi.movePrompt.mock.calls[0]
    expect(id).toBe('p-in')
    expect(to).toEqual({ labelId: 'default_ann', memberUids: ['ann'] })
    expect(changes).toMatchObject({ label: 'private', title: 'Attached' })
    expect(dbApi.updatePrompt).not.toHaveBeenCalled()
  })

  it('updates in place when the label stays', async () => {
    renderTab([attached])

    editLabel('team')

    await waitFor(() => expect(dbApi.updatePrompt).toHaveBeenCalled())
    expect(dbApi.movePrompt).not.toHaveBeenCalled()
  })

  it("does not let a member change the label of another user's prompt", async () => {
    renderTab([theirs])

    openEditor()

    expect(document.getElementById('prompt-label').readOnly).toBe(true)
  })

  it("attaches the owner's older prompts when sharing is turned on", async () => {
    renderTab([attached, older])

    fireEvent.click(screen.getByRole('button', { name: /share/i }))
    fireEvent.click(screen.getByRole('button', { name: 'mock enable' }))

    await waitFor(() => expect(dbApi.movePrompt).toHaveBeenCalledTimes(1))
    expect(dbApi.movePrompt).toHaveBeenCalledWith('p-old', { labelId: 'L-team', memberUids: ['ann', 'bob'] }, {})
  })

  it('takes out a prompt that was renamed earlier but never moved, when sharing is turned on', async () => {
    renderTab([attached, { ...attached, id: 'p-stray', title: 'Stray', label: 'private' }])

    fireEvent.click(screen.getAllByRole('button', { name: /share/i }).at(-1))
    fireEvent.click(screen.getByRole('button', { name: 'mock enable' }))

    await waitFor(() => expect(dbApi.movePrompt).toHaveBeenCalledTimes(1))
    expect(dbApi.movePrompt).toHaveBeenCalledWith('p-stray', { labelId: 'default_ann', memberUids: ['ann'] }, {})
  })

  it('shows the share dialog the current label, not the one it opened with', async () => {
    renderTab([attached])
    fireEvent.click(screen.getByRole('button', { name: /share/i }))

    React.act(() => emitLabels([{ ...teamLabel, memberUids: ['ann'] }]))

    expect(screen.getByText('members: ann')).toBeInTheDocument()
  })

  it('shows the save error outside the tab pane, so the editor cannot cover it', async () => {
    const { container } = renderTab([attached])
    dbApi.updatePrompt.mockRejectedValue(new Error('denied'))
    vi.spyOn(console, 'error').mockImplementation(() => {})

    editLabel('team')

    const toast = await screen.findByRole('status')
    expect(toast).toHaveTextContent(/failed to save/i)
    expect(container.contains(toast)).toBe(false)
  })
})
