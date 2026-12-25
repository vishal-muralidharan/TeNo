/** Terminal: open, copy, find, and the reminder commands. */
import React from 'react'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import Terminal from '../../src/components/Terminal'

const ALL_TABS = ['links', 'cart', 'reminders', 'prompts', 'timer']
const LINKS = [
  { id: 'l1', nickname: 'Docs', url: 'https://docs.example' },
  { id: 'l2', nickname: 'Docs Archive', url: 'https://archive.example', label: 'work' },
  { id: 'l3', nickname: 'Mail', url: 'https://mail.example' },
  { id: 'l4', nickname: 'Bad', url: 'javascript:alert(1)' },
  { id: 'l5', nickname: 'Maps', url: 'https://maps.example' },
]
const CART = [{ id: 'c1', nickname: 'Desk Lamp', url: 'https://shop.example/lamp' }]
const REMINDERS = [{ id: 'r1', text: 'Call the Shop' }, { id: 'r2', text: 'Pay rent' }]
const PROMPTS = [
  { id: 'p1', title: 'Blog outline', label: 'writing', content: 'About {{topic}} for {{who}}' },
  { id: 'p2', title: 'Review', content: 'Check this $& text' },
  { id: 'p3', title: 'Empty', content: '' },
]

let props
let writeText
const run = async (command) => {
  const input = screen.getByRole('textbox')
  fireEvent.change(input, { target: { value: command } })
  fireEvent.keyDown(input, { key: 'Enter' })
  await waitFor(() => expect(input.value).toBe(''))
}
const output = () => [...document.querySelectorAll('.terminal-output-line')].slice(1).map((line) => line.textContent)
const open = (overrides) => {
  props = { user: { displayName: 'Al' }, tabIds: ALL_TABS, setActiveTab: vi.fn(), onExit: vi.fn(), savedLinks: LINKS, cartItems: CART, reminders: REMINDERS, prompts: PROMPTS, onLinkOpen: vi.fn(), addReminder: vi.fn(async () => ({ message: 'reminder added.' })), deleteAllReminders: vi.fn(async () => ({ message: 'BOOM' })), ...overrides }
  render(<Terminal {...props} />)
}

beforeEach(() => {
  vi.spyOn(window, 'open').mockReturnValue(null)
  vi.spyOn(console, 'error').mockImplementation(() => {})
  writeText = vi.fn(async () => {})
  Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
})
afterEach(() => { cleanup(); vi.restoreAllMocks() })

describe('cart prices', () => {
  const cartItems = [{ ...CART[0], price: '₹1,299' }, { id: 'c2', nickname: 'Pen', url: 'https://shop.example/pen' }]

  it('ct ls and find show them', async () => {
    open({ cartItems })
    await run('ct ls')
    expect(output()).toEqual(['- Desk Lamp: https://shop.example/lamp (₹1,299)', '- Pen: https://shop.example/pen'])
  })
  it('the receipt has them on a line of their own, inside its frame', async () => {
    open({ cartItems })
    await run('ct checkout')
    const lines = output()
    expect(lines).toContain(`|     ₹1,299${' '.repeat(16)}|`)
    expect(lines.at(-1)).toHaveLength(`|     ₹1,299${' '.repeat(16)}|`.length)
  })
})

describe('ln open and ct open', () => {
  it.each([['ln open mail', 'l3'], ['ln open MAI', 'l3'], ['ln open docs a', 'l2'], ['ln open docs', 'l1']])('%s opens the link and counts it', async (command, id) => {
    open()
    await run(command)
    const link = LINKS.find((item) => item.id === id)
    expect(window.open).toHaveBeenCalledExactlyOnceWith(link.url, '_blank', 'noopener,noreferrer')
    expect(props.onLinkOpen).toHaveBeenCalledExactlyOnceWith({ collectionName: 'saved_links', link })
    expect(output()).toEqual([`opening ${link.nickname}.`])
  })
  it('opens a cart item', async () => {
    open()
    await run('ct open desk')
    expect(window.open).toHaveBeenCalledWith('https://shop.example/lamp', '_blank', 'noopener,noreferrer')
    expect(props.onLinkOpen).toHaveBeenCalledWith({ collectionName: 'cart_items', link: CART[0] })
  })
  it('lists several matches instead of guessing', async () => {
    open()
    await run('ln open ma')
    expect(output()).toEqual(['2 matches for ma. type more of the name:', '- Mail: https://mail.example', '- Maps: https://maps.example'])
    expect(window.open).not.toHaveBeenCalled()
    expect(props.onLinkOpen).not.toHaveBeenCalled()
  })
  it.each([
    ['ln open zzz', 'link not found: zzz'], ['ct open zzz', 'cart item not found: zzz'], ['ln open', 'usage: ln open [nickname]'],
    ['ln open bad', 'refusing to open a link that is not http or https.'],
  ])('%s opens nothing', async (command, message) => {
    open()
    await run(command)
    expect(output()).toEqual([message])
    expect(window.open).not.toHaveBeenCalled()
    expect(props.onLinkOpen).not.toHaveBeenCalled()
  })
})

describe('pr', () => {
  it('lists the prompts', async () => {
    open()
    await run('pr ls')
    expect(output()).toEqual(['- Blog outline (writing)', '- Review', '- Empty'])
  })
  it('says when there are none', async () => {
    open({ prompts: [] })
    await run('pr ls')
    expect(output()).toEqual(['no saved prompts.'])
  })
  it('copies the text and names the variables left in it', async () => {
    open()
    await run('pr copy blog')
    expect(writeText).toHaveBeenCalledExactlyOnceWith('About {{topic}} for {{who}}')
    expect(output()).toEqual(['copied Blog outline.', 'still to fill in: {{topic}}, {{who}}'])
    await run('pr copy review')
    expect(writeText).toHaveBeenLastCalledWith('Check this $& text')
    expect(output().at(-1)).toBe('copied Review.')
  })
  it('says when the clipboard fails or there is nothing to copy', async () => {
    writeText.mockRejectedValue(new Error('denied'))
    open()
    await run('pr copy review')
    await run('pr copy empty')
    await run('pr copy zzz')
    expect(output()).toEqual(['could not copy, try again.', 'this prompt is empty.', 'prompt not found: zzz'])
  })
})

describe('find', () => {
  it('searches every tab', async () => {
    open()
    await run('find shop')
    expect(output()).toEqual(['cart: 1', '- Desk Lamp: https://shop.example/lamp', 'reminders: 1', '- [0] Call the Shop'])
    await run('find topic')
    expect(output().slice(-2)).toEqual(['prompts: 1', '- Blog outline (writing)'])
  })
  it('leaves out tabs that are off', async () => {
    open({ tabIds: ['links', 'reminders'] })
    await run('find shop')
    expect(output()).toEqual(['reminders: 1', '- [0] Call the Shop'])
  })
  it('shortens a long list', async () => {
    open({ savedLinks: Array.from({ length: 13 }, (_, i) => ({ id: `${i}`, nickname: `n${i}`, url: 'https://same.example' })) })
    await run('find same')
    expect(output()).toHaveLength(12)
    expect(output().at(-1)).toBe('  and 3 more.')
  })
  it('says when nothing is found or nothing is asked', async () => {
    open()
    await run('find zzz')
    await run('find')
    expect(output()).toEqual(['nothing found for: zzz', 'usage: find [text]'])
  })
})

describe('rm', () => {
  it('keeps capital letters in a new reminder', async () => {
    open()
    await run('RM Add Call Dr. Smith')
    expect(props.addReminder).toHaveBeenCalledExactlyOnceWith('Call Dr. Smith')
  })
  it.each(['rm nuke', 'rm nuke now'])('%s deletes nothing and says how', async (command) => {
    open()
    await run(command)
    expect(props.deleteAllReminders).not.toHaveBeenCalled()
    expect(output()).toEqual(["this deletes all 2 active reminders. type 'rm nuke yes' to do it."])
  })
  it('rm nuke yes deletes', async () => {
    open()
    await run('rm nuke YES')
    expect(props.deleteAllReminders).toHaveBeenCalledTimes(1)
  })
  it('rm nuke leaves out shared reminders', async () => {
    const shared = { id: 'r9', text: 'Shared', labelId: 'team', ownerId: 'bob' }
    open({ reminders: [...REMINDERS, shared] })
    await run('rm nuke')
    expect(output()).toEqual(["this deletes all 2 active reminders. type 'rm nuke yes' to do it."])
    cleanup()
    open({ reminders: [shared] })
    await run('rm nuke')
    expect(output()).toEqual(['only shared reminders left. those stay.'])
  })
  it('rm nuke without reminders says so', async () => {
    open({ reminders: [] })
    await run('rm nuke')
    expect(output()).toEqual(['no active reminders.'])
  })
})

describe('help', () => {
  it('lists the new commands', async () => {
    open()
    await run('help')
    expect(output()).toContain('- pr')
    await run('help pr')
    expect(output().slice(-3)).toEqual(['prompts commands:', '- ls', '- copy [title]'].map((line) => line.replace('prompts', 'pr')))
    await run('help general')
    expect(output()).toContain('- find [text]')
    await run('help ln')
    expect(output()).toContain('- open [nickname]')
    await run('help rm')
    expect(output()).toContain('- nuke yes')
  })
  it('hides the commands of tabs that are off', async () => {
    open({ tabIds: ['links', 'timer'] })
    await run('help')
    expect(output()).toEqual(['help sections:', '- general', '- ln', '- tm', 'type help [section] for more detail.'])
    await run('help help')
    expect(output().at(-1)).toBe('usage: help [general|ln|tm]')
    await run('help pr')
    expect(output().at(-1)).toBe('prompts module is disabled.')
    await run('pr ls')
    expect(output().at(-1)).toBe('prompts module is disabled.')
  })
})
