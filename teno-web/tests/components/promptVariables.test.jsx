/** {{variables}} in a prompt are asked for when it is copied, and listed in the editor. */

import React from 'react'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'

vi.mock('../../src/ThemeContext', () => ({ useTheme: () => ({ styleMode: 'minimal' }) }))
vi.mock('../../src/firebase', () => ({ auth: {}, db: {} }))

import PromptCard from '../../src/components/PromptCard'
import PromptEditorModal from '../../src/components/PromptEditorModal'

const open = (prompt, props) => render(<PromptCard prompt={prompt} {...props} />)
const copyCard = () => fireEvent.click(screen.getByTestId('prompt-card-p1'))

const makePrompt = (content, extra = {}) => ({ id: 'p1', title: 'Review', content, label: '', ownerId: 'u1', memberUids: ['u1'], currentVersionId: 'v1', versions: [{ id: 'v1', content }], ...extra })
const TEXT = 'Write about {{topic}} in a {{tone}} tone. {{topic}}!'
const dialog = () => screen.queryByRole('dialog')
const names = () => [...document.querySelectorAll('.variables-field label')].map((label) => label.textContent)
const field = (name) => screen.getByLabelText(name)
const type = (name, value) => fireEvent.change(field(name), { target: { value } })
const click = (name) => fireEvent.click(within(dialog()).getByRole('button', { name }))
const copiedText = () => writeText.mock.calls.at(-1)?.[0]

let writeText
beforeEach(() => {
  writeText = vi.fn(async () => {})
  Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
  vi.spyOn(console, 'error').mockImplementation(() => {})
})
afterEach(() => { cleanup(); vi.restoreAllMocks() })

describe('copying a prompt with variables', () => {
  it('still copies in one click without variables', async () => {
    open(makePrompt('Plain {text}'))
    copyCard()
    await waitFor(() => expect(copiedText()).toBe('Plain {text}'))
    expect(dialog()).toBeNull()
  })

  it('asks once for each variable and copies the filled text', async () => {
    const prompt = makePrompt(TEXT)
    open(prompt)
    copyCard()
    expect(names()).toEqual(['topic', 'tone'])
    expect(document.activeElement).toBe(field('topic'))
    expect(writeText).not.toHaveBeenCalled()
    type('topic', 'tea $& <b>\ncakes')
    type('tone', 'calm')
    click('[ copy ]')
    await waitFor(() => expect(copiedText()).toBe('Write about tea $& <b>\ncakes in a calm tone. tea $& <b>\ncakes!'))
    await waitFor(() => expect(dialog()).toBeNull())
    expect(prompt).toEqual(makePrompt(TEXT))
  })

  it('says which blank values stay in the text', async () => {
    open(makePrompt(TEXT))
    copyCard()
    expect(within(dialog()).getByRole('status').textContent).toBe('blank, stays in the text: {{topic}}, {{tone}}')
    type('topic', 'tea')
    expect(within(dialog()).getByRole('status').textContent).toBe('blank, stays in the text: {{tone}}')
    click('[ copy ]')
    await waitFor(() => expect(copiedText()).toBe('Write about tea in a {{tone}} tone. tea!'))
  })

  it('copies as is', async () => {
    open(makePrompt(TEXT))
    copyCard()
    type('topic', 'tea')
    click('[ copy as is ]')
    await waitFor(() => expect(copiedText()).toBe(TEXT))
  })

  it('closes with Escape and copies nothing', () => {
    open(makePrompt(TEXT))
    copyCard()
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(dialog()).toBeNull()
    expect(writeText).not.toHaveBeenCalled()
  })

  it('shows a clipboard failure and keeps the values', async () => {
    writeText.mockRejectedValueOnce(new Error('denied'))
    open(makePrompt(TEXT))
    copyCard()
    type('topic', 'tea')
    click('[ copy ]')
    expect((await screen.findByRole('alert')).textContent).toBe('could not copy, try again.')
    expect(field('topic').value).toBe('tea')
    click('[ copy ]')
    await waitFor(() => expect(dialog()).toBeNull())
  })

  it('shows a clipboard failure for a prompt without variables', async () => {
    writeText.mockRejectedValueOnce(new Error('denied'))
    open(makePrompt('Plain'))
    copyCard()
    expect((await screen.findByRole('alert')).textContent).toBe('could not copy, try again.')
  })

  it('takes a variable with the name of a built-in property', () => {
    open(makePrompt('{{constructor}}'))
    copyCard()
    expect(field('constructor').value).toBe('')
  })
})

it('works for a viewer of a shared prompt', async () => {
  open(makePrompt(TEXT, { ownerId: 'someone-else' }), { readOnly: true, onEdit: vi.fn() })
  copyCard()
  type('topic', 'tea')
  click('[ copy ]')
  await waitFor(() => expect(copiedText()).toContain('about tea'))
})

it('a click inside the dialog does not reach the card', () => {
  open(makePrompt(TEXT))
  copyCard()
  click('[ cancel ]')
  expect(dialog()).toBeNull()
})

describe('the editor', () => {
  const note = () => document.getElementById('prompt-variables').textContent
  it('lists the variables while typing, and explains them when there are none', () => {
    render(<PromptEditorModal onSave={vi.fn()} onClose={vi.fn()} />)
    expect(note()).toBe('tip: write {{topic}} to fill it in when you copy.')
    fireEvent.change(document.getElementById('prompt-content'), { target: { value: 'a {{b}} {{c}} {{b}} {{' } })
    expect(note()).toBe('variables: b, c')
  })

  it('shows a clipboard failure', async () => {
    writeText.mockRejectedValue(new Error('denied'))
    render(<PromptEditorModal prompt={makePrompt('Plain')} readOnly onSave={vi.fn()} onClose={vi.fn()} />)
    fireEvent.click(document.querySelector('.prompt-editor-btn-copy-older'))
    expect((await screen.findByRole('alert')).textContent).toBe('could not copy, try again.')
  })
})
