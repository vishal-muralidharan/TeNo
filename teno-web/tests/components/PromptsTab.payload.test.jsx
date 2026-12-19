import React from 'react'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import PromptsTab from '../../src/components/PromptsTab'

vi.mock('../../src/ThemeContext', () => ({
  useTheme: vi.fn(),
}))
import { useTheme } from '../../src/ThemeContext'

vi.mock('../../src/components/ShareModal', () => ({
  default: () => null,
}))

const mockUser = { uid: 'user-123', displayName: 'Alice Tester', email: 'alice@example.com' }

const mockPrompts = [
  {
    id: 'p-1',
    title: 'Code Refactor Prompt',
    content: 'Review code for clean architecture.',
    label: 'coding',
    createdAt: { toMillis: () => 1000 },
  },
]

const mockLabels = [
  {
    id: 'lbl-1',
    name: 'coding',
    type: 'prompts',
    isShared: true,
    memberUids: ['user-123', 'user-456'],
    members: { 'user-123': { role: 'owner' }, 'user-456': { role: 'editor' } },
  },
]

describe('PromptsTab save payload', () => {
  let dbApi

  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(useTheme).mockReturnValue({ styleMode: 'minimal' })
    dbApi = {
      subscribePrompts: vi.fn((cb) => {
        cb({ docs: mockPrompts.map((p) => ({ id: p.id, data: () => p })) })
        return vi.fn()
      }),
      subscribeLabelsForSection: vi.fn((type, cb) => {
        cb({ docs: mockLabels.map((l) => ({ id: l.id, data: () => l })) })
        return vi.fn()
      }),
      addPrompt: vi.fn().mockResolvedValue({ id: 'p-new' }),
      updatePrompt: vi.fn().mockResolvedValue(undefined),
      deletePrompt: vi.fn().mockResolvedValue(undefined),
      createOrGetLabel: vi.fn().mockResolvedValue('lbl-id'),
    }
  })

  it('editing a prompt calls updatePrompt without labelId or memberUids', async () => {
    render(<PromptsTab user={mockUser} dbApi={dbApi} />)

    const section = screen.getByTestId('prompt-section-coding')
    fireEvent.click(section.querySelector('.prompt-card-btn-edit'))
    fireEvent.change(screen.getByPlaceholderText('prompt_title...'), {
      target: { value: 'Code Refactor Prompt v2' },
    })
    fireEvent.click(screen.getByRole('button', { name: /> \.\/update|Update Current/i }))

    await waitFor(() => expect(dbApi.updatePrompt).toHaveBeenCalledTimes(1))
    const [id, payload] = dbApi.updatePrompt.mock.calls[0]
    expect(id).toBe('p-1')
    expect(payload.title).toBe('Code Refactor Prompt v2')
    expect(payload).not.toHaveProperty('labelId')
    expect(payload).not.toHaveProperty('memberUids')
  })

  it('creating under a shared label calls addPrompt with labelId and memberUids', async () => {
    render(<PromptsTab user={mockUser} dbApi={dbApi} />)

    fireEvent.click(screen.getByRole('button', { name: '[+ add_prompt]' }))
    fireEvent.change(screen.getByPlaceholderText('prompt_title...'), { target: { value: 'New Coder' } })
    fireEvent.change(screen.getByPlaceholderText('label...'), { target: { value: 'coding' } })
    fireEvent.change(screen.getByPlaceholderText('type_prompt_content_here...'), {
      target: { value: 'Code prompt' },
    })
    fireEvent.click(screen.getByRole('button', { name: '[ save ]' }))

    await waitFor(() => expect(dbApi.addPrompt).toHaveBeenCalledTimes(1))
    expect(dbApi.addPrompt).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'New Coder',
        label: 'coding',
        labelId: 'lbl-1',
        memberUids: ['user-123', 'user-456'],
      })
    )
    expect(dbApi.updatePrompt).not.toHaveBeenCalled()
  })
})
