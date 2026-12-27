import React from 'react'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import PromptCard from '../../src/components/PromptCard'

vi.mock('../../src/ThemeContext', () => ({
  useTheme: vi.fn(),
}))
import { useTheme } from '../../src/ThemeContext'

const mockPrompt = {
  id: 'prompt-1',
  title: 'Revision Prompt',
  content: 'You are a meticulous technical editor. Review the text for tone, precision, and clarity.',
  labelId: 'label-123',
  ownerId: 'user-1',
}

describe('PromptCard', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(useTheme).mockReturnValue({ styleMode: 'minimal' })
    Object.assign(navigator, {
      clipboard: {
        writeText: vi.fn().mockResolvedValue(undefined),
      },
    })
  })

  it('renders prompt title and clamped content preview', () => {
    render(<PromptCard prompt={mockPrompt} />)

    expect(screen.getByText('Revision Prompt')).toBeInTheDocument()
    expect(screen.getByText(/You are a meticulous technical editor/i)).toBeInTheDocument()
  })

  it('renders the same action icons as the link cards in minimal mode', () => {
    vi.mocked(useTheme).mockReturnValue({ styleMode: 'minimal' })
    render(<PromptCard prompt={mockPrompt} onEdit={vi.fn()} onDelete={vi.fn()} />)

    const card = screen.getByRole('button', { name: /Prompt: Revision Prompt/i })
    expect(card).toHaveClass('prompt-card--minimal')

    for (const name of ['copy', 'edit', 'delete']) {
      const button = screen.getByRole('button', { name })
      expect(button).toHaveClass('icon-btn')
      expect(button.querySelector('svg')).toBeInTheDocument()
      expect(button).toHaveTextContent('')
    }
  })

  it('renders modern controls in modern mode', () => {
    vi.mocked(useTheme).mockReturnValue({ styleMode: 'modern' })
    render(<PromptCard prompt={mockPrompt} onEdit={vi.fn()} onDelete={vi.fn()} />)

    const card = screen.getByRole('button', { name: /Prompt: Revision Prompt/i })
    expect(card).toHaveClass('prompt-card--modern')

    // In modern mode, copy button has title "Copy" and contains an SVG icon
    const copyBtn = screen.getByTitle('Copy')
    expect(copyBtn).toBeInTheDocument()
    expect(copyBtn.querySelector('svg')).toBeInTheDocument()
  })

  it('copies content to clipboard on card click and shows feedback', async () => {
    const onCopySuccess = vi.fn()
    render(<PromptCard prompt={mockPrompt} onCopySuccess={onCopySuccess} />)

    const card = screen.getByRole('button', { name: /Prompt: Revision Prompt/i })
    fireEvent.click(card)

    await waitFor(() => {
      expect(navigator.clipboard.writeText).toHaveBeenCalledWith(mockPrompt.content)
      expect(onCopySuccess).toHaveBeenCalledWith(mockPrompt)
    })

    await waitFor(() => {
      expect(screen.getByText('prompt copied!')).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'copied' })).toBeInTheDocument()
    })
  })

  it('copies content on Enter keypress on card', async () => {
    render(<PromptCard prompt={mockPrompt} />)

    const card = screen.getByRole('button', { name: /Prompt: Revision Prompt/i })
    fireEvent.keyDown(card, { key: 'Enter' })

    await waitFor(() => {
      expect(navigator.clipboard.writeText).toHaveBeenCalledWith(mockPrompt.content)
    })
  })

  it('copies content on Space keypress on card', async () => {
    render(<PromptCard prompt={mockPrompt} />)

    const card = screen.getByRole('button', { name: /Prompt: Revision Prompt/i })
    fireEvent.keyDown(card, { key: ' ' })

    await waitFor(() => {
      expect(navigator.clipboard.writeText).toHaveBeenCalledWith(mockPrompt.content)
    })
  })

  it('copies content on dedicated copy button click', async () => {
    const onCopySuccess = vi.fn()
    render(<PromptCard prompt={mockPrompt} onCopySuccess={onCopySuccess} />)

    const copyBtn = screen.getByRole('button', { name: 'copy' })
    fireEvent.click(copyBtn)

    await waitFor(() => {
      expect(navigator.clipboard.writeText).toHaveBeenCalledWith(mockPrompt.content)
      expect(onCopySuccess).toHaveBeenCalledWith(mockPrompt)
    })
  })

  it('triggers onEdit when edit button is clicked without triggering card click', () => {
    const onEdit = vi.fn()
    const onCopySuccess = vi.fn()
    render(<PromptCard prompt={mockPrompt} onEdit={onEdit} onCopySuccess={onCopySuccess} />)

    const editBtn = screen.getByRole('button', { name: 'edit' })
    fireEvent.click(editBtn)

    expect(onEdit).toHaveBeenCalledWith(mockPrompt)
    expect(onCopySuccess).not.toHaveBeenCalled()
  })

  it('triggers onDelete when delete button is clicked without triggering card click', () => {
    const onDelete = vi.fn()
    const onCopySuccess = vi.fn()
    render(<PromptCard prompt={mockPrompt} onDelete={onDelete} onCopySuccess={onCopySuccess} />)

    const deleteBtn = screen.getByRole('button', { name: 'delete' })
    fireEvent.click(deleteBtn)

    expect(onDelete).toHaveBeenCalledWith(mockPrompt)
    expect(onCopySuccess).not.toHaveBeenCalled()
  })

  it('handles empty prompt content gracefully', () => {
    render(<PromptCard prompt={{ id: 'p2', title: 'Empty' }} />)

    const card = screen.getByRole('button', { name: /Prompt: Empty/i })
    fireEvent.click(card)

    expect(navigator.clipboard.writeText).not.toHaveBeenCalled()
  })

  it('falls back to Untitled when title is missing', () => {
    render(<PromptCard prompt={{ id: 'p3', content: 'Some content' }} />)

    expect(screen.getByText('Untitled Prompt')).toBeInTheDocument()
  })

  it('renders version badge [v1] in minimal mode and copies active version content', async () => {
    vi.mocked(useTheme).mockReturnValue({ styleMode: 'minimal' })
    const versionedPrompt = {
      id: 'vp-1',
      title: 'Multi-version Prompt',
      currentVersionId: 'v2',
      versions: [
        { id: 'v1', content: 'Draft v1 content' },
        { id: 'v2', content: 'Active v2 content' },
      ],
    }

    render(<PromptCard prompt={versionedPrompt} />)

    const badge = screen.getByTestId('prompt-version-badge')
    expect(badge).toHaveTextContent('v2')
    expect(screen.getByText('Active v2 content')).toBeInTheDocument()

    const card = screen.getByRole('button', { name: /Prompt: Multi-version Prompt/i })
    fireEvent.click(card)

    await waitFor(() => {
      expect(navigator.clipboard.writeText).toHaveBeenCalledWith('Active v2 content')
    })
  })

  it('renders sleek Version X pill in modern mode', () => {
    vi.mocked(useTheme).mockReturnValue({ styleMode: 'modern' })
    const versionedPrompt = {
      id: 'vp-2',
      title: 'Prompt with V3',
      currentVersionId: 'v3',
      versions: [
        { id: 'v1', content: 'Draft v1' },
        { id: 'v2', content: 'Draft v2' },
        { id: 'v3', content: 'Draft v3' },
      ],
    }

    render(<PromptCard prompt={versionedPrompt} />)

    const badge = screen.getByTestId('prompt-version-badge')
    expect(badge).toHaveTextContent('Version 3')
  })
})
