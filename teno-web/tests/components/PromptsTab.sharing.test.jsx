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

function renderTab(prompts, startLabel = teamLabel) {
  dbApi = {
    subscribePrompts: vi.fn((cb) => {
      cb(snapshot(prompts))
      return () => {}
    }),
    subscribeLabelsForSection: vi.fn((type, cb) => {
      emitLabels = (labels) => cb(snapshot(labels))
      emitLabels([startLabel])
      return () => {}
    }),
    updatePrompt: vi.fn().mockResolvedValue(),
    addPrompt: vi.fn().mockResolvedValue(),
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

describe('PromptsTab for a viewer', () => {
  const viewerOf = (role) => ({
    ...teamLabel, ownerId: 'bob', members: { bob: { role: 'owner' }, ann: { role } },
  })
  const withHistory = {
    ...theirs,
    currentVersionId: 'v2',
    versions: [{ id: 'v1', content: 'first' }, { id: 'v2', content: 'second' }],
  }

  it('offers no edit, delete or add on a label the user can only view', () => {
    renderTab([withHistory], viewerOf('viewer'))

    expect(screen.queryByRole('button', { name: 'Edit' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Delete' })).toBeNull()
    expect(screen.queryByTitle('Add prompt to team')).toBeNull()
    expect(screen.getByRole('button', { name: 'Copy' })).toBeInTheDocument()
  })

  it('opens the prompt and its history read-only', () => {
    renderTab([withHistory], viewerOf('viewer'))
    fireEvent.click(screen.getByRole('button', { name: 'View' }))

    expect(document.getElementById('prompt-title').readOnly).toBe(true)
    expect(document.getElementById('prompt-label').readOnly).toBe(true)
    expect(document.getElementById('prompt-content').readOnly).toBe(true)
    expect(screen.queryByRole('button', { name: /update current|save as new|restore/i })).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'Version v1' }))
    expect(document.getElementById('prompt-content').value).toBe('first')
    expect(screen.queryByRole('button', { name: /restore/i })).toBeNull()
  })

  it('keeps every control for an editor', () => {
    renderTab([withHistory], viewerOf('editor'))

    expect(screen.getByRole('button', { name: 'Edit' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Delete' })).toBeInTheDocument()
    expect(screen.getByTitle('Add prompt to team')).toBeInTheDocument()
  })

  function addPromptIn(label) {
    fireEvent.click(screen.getByRole('button', { name: 'Add Prompt' }))
    fireEvent.change(document.getElementById('prompt-title'), { target: { value: 'Mine' } })
    fireEvent.change(document.getElementById('prompt-label'), { target: { value: label } })
    fireEvent.change(document.getElementById('prompt-content'), { target: { value: 'kept text' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save Prompt' }))
  }

  it('refuses a new prompt under a label the user can only view, and keeps the text', () => {
    renderTab([withHistory], viewerOf('viewer'))

    addPromptIn(' Team ')

    expect(dbApi.addPrompt).not.toHaveBeenCalled()
    expect(screen.getByRole('status')).toHaveTextContent('You can only view that label')
    expect(document.getElementById('prompt-content').value).toBe('kept text')
  })

  it('refuses renaming a private prompt into a view-only label', () => {
    renderTab([{ ...older, label: 'notes' }], viewerOf('viewer'))

    editLabel('team')

    expect(dbApi.updatePrompt).not.toHaveBeenCalled()
    expect(dbApi.movePrompt).not.toHaveBeenCalled()
    expect(screen.getByRole('status')).toHaveTextContent('You can only view that label')
  })

  it('still saves a private prompt that already carries the name', async () => {
    renderTab([older], viewerOf('viewer'))

    editLabel('team')

    await waitFor(() => expect(dbApi.updatePrompt).toHaveBeenCalled())
  })

  it('lets an editor add a prompt to the label', async () => {
    renderTab([withHistory], viewerOf('editor'))

    addPromptIn('team')

    await waitFor(() => expect(dbApi.addPrompt).toHaveBeenCalled())
    expect(dbApi.addPrompt.mock.calls[0][0]).toMatchObject({ labelId: 'L-team' })
  })
})
