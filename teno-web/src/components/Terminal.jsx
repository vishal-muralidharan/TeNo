import React, { useEffect, useRef, useState } from 'react'
import { copyText } from '../lib/copyText'
import { isSharedItem } from '../lib/itemLabels'
import { matchByName } from '../lib/matchByName'
import { findVariables } from '../lib/promptVariables'
import { matchesLink, matchesReminder, matchesSearch } from '../lib/search'
import { isSafeHttpUrl } from '../lib/url'

const HELP_GROUPS = {
  general: ['help', 'find [text]', 'history', 'date', 'exit', 'hide', 'clear'],
  ln: ['ls', 'open [nickname]', 'new', 'drop [nickname]', 'roulette'],
  ct: ['ls', 'open [nickname]', 'new', 'drop [nickname]', 'checkout'],
  rm: ['ls', 'add [text]', 'done [index]', 'nuke yes'],
  pr: ['ls', 'copy [title]'],
  tm: ['start [minutes]', 'stop', 'status', 'hack'],
}

// The tab behind each command group. A group is hidden while its tab is off.
const GROUP_TABS = { ln: 'links', ct: 'cart', rm: 'reminders', pr: 'prompts', tm: 'timer' }

const MAX_FOUND = 10 // lines `find` shows for each tab

const linkName = (item) => item.nickname || 'untitled'
const cartName = (item) => item.title || item.nickname || 'untitled'
const promptName = (item) => item.title || 'untitled'
const linkLine = (nameOf) => (item) => `- ${nameOf(item)}: ${item.url || ''}`
const cartLine = (item) => `${linkLine(cartName)(item)}${item.price ? ` (${item.price})` : ''}`
const promptLine = (item) => `- ${promptName(item)}${item.label ? ` (${item.label})` : ''}`

const formatTimerMs = (ms) => {
  const totalSeconds = Math.floor(Math.max(0, ms) / 1000)
  const hours = Math.floor(totalSeconds / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  const seconds = totalSeconds % 60
  const hundredths = Math.floor((Math.max(0, ms) % 1000) / 10)
  return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}.${hundredths.toString().padStart(2, '0')}`
}

const normalizeText = (value) => (value || '').trim().toLowerCase()

const randomHex = (length) => Array.from({ length }, () => Math.floor(Math.random() * 16).toString(16)).join('')
const randomBinary = (length) => Array.from({ length }, () => (Math.random() > 0.5 ? '1' : '0')).join('')

export default function Terminal({
  user,
  activeTab,
  setActiveTab,
  // The dashboard's tabs, in the order shown. A feature that is off has no tab.
  tabIds = [],
  onExit,
  onHeightChange,
  savedLinks = [],
  cartItems = [],
  reminders = [],
  prompts = [],
  requestOpenLinksForm,
  requestOpenCartForm,
  deleteLinkByNickname,
  deleteCartItemByNickname,
  addReminder,
  completeReminderByIndex,
  deleteAllReminders,
  onLinkOpen,
  timerApi,
}) {
  const isEnabled = (id) => tabIds.includes(id)
  const helpGroups = ['general', ...Object.keys(GROUP_TABS).filter((group) => isEnabled(GROUP_TABS[group]))]
  const [input, setInput] = useState('')
  const [outputLines, setOutputLines] = useState([
    { id: 0, text: 'terminal ready. type help for commands.' },
  ])
  const [commandHistory, setCommandHistory] = useState([])
  const [historyCursor, setHistoryCursor] = useState(null)
  const shellRef = useRef(null)
  const outputRef = useRef(null)
  const inputRef = useRef(null)
  const lineIdRef = useRef(1)
  const matrixIntervalRef = useRef(null)
  const userLabel = (user?.displayName || user?.email?.split('@')[0] || 'user')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '-')
  const terminalPrompt = `teno/${userLabel} $_ >>`

  const focusInput = () => {
    if (inputRef.current) {
      inputRef.current.focus()
    }
  }

  const handleTerminalPointerDown = (event) => {
    if (event.target === inputRef.current) return
    focusInput()
  }

  useEffect(() => {
    if (outputRef.current) {
      outputRef.current.scrollTop = outputRef.current.scrollHeight
    }
  }, [outputLines])

  useEffect(() => {
    if (inputRef.current) {
      inputRef.current.focus()
    }
  }, [])

  useEffect(() => {
    return () => {
      if (matrixIntervalRef.current) {
        clearInterval(matrixIntervalRef.current)
      }
    }
  }, [])

  useEffect(() => {
    if (!shellRef.current || !onHeightChange) return undefined

    const emitHeight = () => {
      const height = shellRef.current?.getBoundingClientRect?.().height
      if (height) {
        onHeightChange(Math.round(height))
      }
    }

    emitHeight()

    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(() => emitHeight())
      observer.observe(shellRef.current)
      return () => observer.disconnect()
    }

    window.addEventListener('resize', emitHeight)
    return () => window.removeEventListener('resize', emitHeight)
  }, [onHeightChange])

  const pushOutputLine = (text) => {
    setOutputLines((current) => [...current, { id: lineIdRef.current++, kind: 'output', text }])
  }

  const pushCommandLine = (text) => {
    setOutputLines((current) => [...current, { id: lineIdRef.current++, kind: 'command', text }])
  }

  const getCommandPrefix = () => terminalPrompt

  const pushBlock = (text) => {
    String(text)
      .split('\n')
      .forEach((line) => pushOutputLine(line))
  }

  const clearMatrix = () => {
    if (matrixIntervalRef.current) {
      clearInterval(matrixIntervalRef.current)
      matrixIntervalRef.current = null
    }
  }

  const clearOutput = () => {
    clearMatrix()
    setOutputLines([])
  }

  const renderHelpGroup = (groupName) => {
    const normalized = normalizeText(groupName)
    if (normalized === 'help') {
      pushOutputLine(`usage: help [${helpGroups.join('|')}]`)
      return
    }

    if (normalized === 'general') {
      pushOutputLine('general commands:')
      HELP_GROUPS.general.forEach((item) => pushOutputLine(`- ${item}`))
      pushOutputLine(`- cd ${tabIds.join('/')}`)
      return
    }

    if (GROUP_TABS[normalized] && !isEnabled(GROUP_TABS[normalized])) {
      pushOutputLine(`${GROUP_TABS[normalized]} module is disabled.`)
      return
    }

    if (helpGroups.includes(normalized)) {
      pushOutputLine(`${normalized} commands:`)
      HELP_GROUPS[normalized].forEach((item) => pushOutputLine(`- ${item}`))
      return
    }

    pushOutputLine(`help section not found: ${normalized}`)
  }

  const logReceipt = () => {
    const width = 27
    const lines = [
      `+${'-'.repeat(width)}+`,
      `| checkout receipt${' '.repeat(width - ' checkout receipt'.length + 1)}|`,
      `+${'-'.repeat(width)}+`,
    ]

    if (cartItems.length === 0) {
      lines.push(`| cart is empty.${' '.repeat(width - ' cart is empty.'.length + 1)}|`)
    } else {
      cartItems.forEach((item, index) => {
        const label = item.title || item.nickname || item.url || 'untitled'
        const content = `${String(index + 1).padStart(2, '0')}. ${label}`
        lines.push(`| ${content.slice(0, width - 2).padEnd(width - 1, ' ')}|`)
        if (item.price) lines.push(`| ${`    ${item.price}`.slice(0, width - 2).padEnd(width - 1, ' ')}|`)
      })
    }

    lines.push(`+${'-'.repeat(width)}+`)
    pushBlock(lines.join('\n'))
  }

  const navigateTo = (tabName) => {
    setActiveTab(tabIds.indexOf(tabName))
  }

  /** The one item with this name, or undefined after saying why there is none. */
  const pickByName = (items, { nameOf, lineOf, typed, kind, usage }) => {
    if (!typed) {
      pushOutputLine(`usage: ${usage}`)
      return undefined
    }
    const matches = matchByName(items, nameOf, typed)
    if (matches.length === 1) return matches[0]
    if (matches.length === 0) {
      pushOutputLine(`${kind} not found: ${typed}`)
      return undefined
    }
    pushOutputLine(`${matches.length} matches for ${typed}. type more of the name:`)
    matches.forEach((item) => pushOutputLine(lineOf(item)))
    return undefined
  }

  const openLink = (collectionName, link, name) => {
    if (!isSafeHttpUrl(link.url)) {
      pushOutputLine('refusing to open a link that is not http or https.')
      return
    }
    void onLinkOpen?.({ collectionName, link })
    window.open(link.url, '_blank', 'noopener,noreferrer')
    pushOutputLine(`opening ${name}.`)
  }

  const copyPrompt = async (prompt) => {
    if (!prompt.content) {
      pushOutputLine('this prompt is empty.')
      return
    }
    try {
      await copyText(prompt.content)
    } catch (error) {
      console.error('Failed to copy prompt:', error)
      pushOutputLine('could not copy, try again.')
      return
    }
    pushOutputLine(`copied ${promptName(prompt)}.`)
    const variables = findVariables(prompt.content)
    if (variables.length > 0) pushOutputLine(`still to fill in: ${variables.map((name) => `{{${name}}}`).join(', ')}`)
  }

  const findEverywhere = (query) => {
    const groups = [
      { tab: 'links', items: savedLinks, matches: matchesLink, lineOf: linkLine(linkName) },
      { tab: 'cart', items: cartItems, matches: (text, item) => matchesLink(text, item) || matchesSearch(text, [item.title]), lineOf: cartLine },
      { tab: 'reminders', items: reminders, matches: matchesReminder, lineOf: (item) => `- [${reminders.indexOf(item)}] ${item.text || 'untitled'}` },
      { tab: 'prompts', items: prompts, matches: (text, item) => matchesSearch(text, [item.title, item.label, item.content]), lineOf: promptLine },
    ]
    let total = 0
    groups.filter(({ tab }) => isEnabled(tab)).forEach(({ tab, items, matches, lineOf }) => {
      const found = items.filter((item) => matches(query, item))
      if (found.length === 0) return
      total += found.length
      pushOutputLine(`${tab}: ${found.length}`)
      found.slice(0, MAX_FOUND).forEach((item) => pushOutputLine(lineOf(item)))
      if (found.length > MAX_FOUND) pushOutputLine(`  and ${found.length - MAX_FOUND} more.`)
    })
    if (total === 0) pushOutputLine(`nothing found for: ${query}`)
  }

  const executeCommand = async (rawInput) => {
    const trimmed = rawInput.trim()
    const tokens = trimmed.split(/\s+/)
    const command = (tokens[0] || '').toLowerCase()
    const arg = tokens.slice(1).join(' ')

    if (command === 'help') {
      if (!arg) {
        pushOutputLine('help sections:')
        helpGroups.forEach((group) => pushOutputLine(`- ${group}`))
        pushOutputLine("type help [section] for more detail.")
        return
      }

      renderHelpGroup(arg)
      return
    }

    if (command === 'find') {
      if (arg) findEverywhere(arg)
      else pushOutputLine('usage: find [text]')
      return
    }

    if (command === 'history') {
      if (commandHistory.length === 0) {
        pushOutputLine('no history yet.')
        return
      }

      commandHistory.forEach((item, index) => pushOutputLine(`${index + 1}. ${item}`))
      return
    }

    if (command === 'date') {
      pushOutputLine(new Date().toISOString())
      return
    }

    if (command === 'exit') {
      clearMatrix()
      onExit()
      return
    }

    if (command === 'hide') {
      clearMatrix()
      onExit()
      return
    }

    if (command === 'clear') {
      clearOutput()
      return
    }

    if (command === 'cd') {
      if (isEnabled(arg)) {
        navigateTo(arg)
        pushOutputLine(`switched to ${arg}.`)
      } else {
        pushOutputLine(`unknown destination: ${arg}`)
      }
      return
    }

    if (command === 'ln') {
      if (!isEnabled('links')) {
        pushOutputLine('links module is disabled.')
        return
      }
      const subcommand = (tokens[1] || '').toLowerCase()
      const value = tokens.slice(2).join(' ')

      if (subcommand === 'ls') {
        if (savedLinks.length === 0) {
          pushOutputLine('no saved links.')
          return
        }

        savedLinks.forEach((item) => {
          pushOutputLine(linkLine(linkName)(item))
        })
        return
      }

      if (subcommand === 'open') {
        const link = pickByName(savedLinks, { nameOf: linkName, lineOf: linkLine(linkName), typed: value, kind: 'link', usage: 'ln open [nickname]' })
        if (link) openLink('saved_links', link, linkName(link))
        return
      }

      if (subcommand === 'new') {
        navigateTo('links')
        requestOpenLinksForm?.()
        pushOutputLine('links form opened.')
        return
      }

      if (subcommand === 'drop') {
        const result = await deleteLinkByNickname?.(value)
        pushOutputLine(result?.message || `link not found: ${value}`)
        return
      }

      if (subcommand === 'roulette') {
        if (savedLinks.length === 0) {
          pushOutputLine('no saved links to roulette.')
          return
        }

        const chosenLink = savedLinks[Math.floor(Math.random() * savedLinks.length)]
        openLink('saved_links', chosenLink, chosenLink.nickname || chosenLink.url)
        return
      }
    }

    if (command === 'ct') {
      if (!isEnabled('cart')) {
        pushOutputLine('cart module is disabled.')
        return
      }
      const subcommand = (tokens[1] || '').toLowerCase()
      const value = tokens.slice(2).join(' ')

      if (subcommand === 'ls') {
        if (cartItems.length === 0) {
          pushOutputLine('cart is empty.')
          return
        }

        cartItems.forEach((item) => {
          pushOutputLine(cartLine(item))
        })
        return
      }

      if (subcommand === 'open') {
        const item = pickByName(cartItems, { nameOf: cartName, lineOf: cartLine, typed: value, kind: 'cart item', usage: 'ct open [nickname]' })
        if (item) openLink('cart_items', item, cartName(item))
        return
      }

      if (subcommand === 'new') {
        navigateTo('cart')
        requestOpenCartForm?.()
        pushOutputLine('cart form opened.')
        return
      }

      if (subcommand === 'drop') {
        const result = await deleteCartItemByNickname?.(value)
        pushOutputLine(result?.message || `cart item not found: ${value}`)
        return
      }

      if (subcommand === 'checkout') {
        logReceipt()
        return
      }
    }

    if (command === 'rm') {
      if (!isEnabled('reminders')) {
        pushOutputLine('reminders module is disabled.')
        return
      }
      const subcommand = (tokens[1] || '').toLowerCase()
      const value = tokens.slice(2).join(' ')

      if (subcommand === 'ls') {
        if (reminders.length === 0) {
          pushOutputLine('no active reminders.')
          return
        }

        reminders.forEach((item, index) => {
          pushOutputLine(`[${index}] ${item.text || 'untitled'}`)
        })
        return
      }

      if (subcommand === 'add') {
        const result = await addReminder?.(value)
        pushOutputLine(result?.message || 'reminder added.')
        return
      }

      if (subcommand === 'done') {
        const index = Number.parseInt(value, 10)
        const result = await completeReminderByIndex?.(index)
        pushOutputLine(result?.message || `reminder ${index} completed.`)
        return
      }

      if (subcommand === 'nuke') {
        // The ones in shared labels stay
        const count = reminders.filter((reminder) => !isSharedItem(reminder)).length
        if (value.toLowerCase() !== 'yes') {
          if (count > 0) pushOutputLine(`this deletes all ${count} active reminders. type 'rm nuke yes' to do it.`)
          else pushOutputLine(reminders.length === 0 ? 'no active reminders.' : 'only shared reminders left. those stay.')
          return
        }
        const result = await deleteAllReminders?.()
        pushOutputLine(result?.message || '\\o/ BOOM')
        return
      }
    }

    if (command === 'pr') {
      if (!isEnabled('prompts')) {
        pushOutputLine('prompts module is disabled.')
        return
      }
      const subcommand = (tokens[1] || '').toLowerCase()
      const value = tokens.slice(2).join(' ')

      if (subcommand === 'ls') {
        if (prompts.length === 0) pushOutputLine('no saved prompts.')
        prompts.forEach((item) => pushOutputLine(promptLine(item)))
        return
      }

      if (subcommand === 'copy') {
        const prompt = pickByName(prompts, { nameOf: promptName, lineOf: promptLine, typed: value, kind: 'prompt', usage: 'pr copy [title]' })
        if (prompt) await copyPrompt(prompt)
        return
      }
    }

    if (command === 'tm') {
      if (!isEnabled('timer')) {
        pushOutputLine('timer module is disabled.')
        return
      }
      const subcommand = (tokens[1] || '').toLowerCase()
      const value = tokens[2]

      if (subcommand === 'start') {
        const result = timerApi?.startTimerCountdown?.(value)
        pushOutputLine(result?.message || 'timer started.')
        return
      }

      if (subcommand === 'stop') {
        const result = timerApi?.stopTimer?.()
        pushOutputLine(result?.message || 'timer stopped.')
        return
      }

      if (subcommand === 'status') {
        pushOutputLine(timerApi?.getTimerStatus?.() || `time remaining: ${formatTimerMs(timerApi?.timerDisplayMs || 0)}`)
        return
      }

      if (subcommand === 'hack') {
        timerApi?.startTimerCountdown?.(1)
        pushOutputLine(`root@system: ${randomHex(8)}::${randomBinary(8)}`)
        pushOutputLine(`decoding payload ${randomHex(6)}`)
        pushOutputLine(`packet stream ${randomBinary(16)}`)
        return
      }
    }

    if (command === 'sudo') {
      pushOutputLine('user is not in the sudoers file. this incident will be reported.')
      return
    }

    if (command === 'ping') {
      pushOutputLine(`reply from ${arg || 'input'}: bytes=32 time=14ms ttl=117.`)
      return
    }

    if (command === 'matrix') {
      clearMatrix()
      pushOutputLine('opening matrix stream...')
      let linesPushed = 0
      matrixIntervalRef.current = setInterval(() => {
        pushOutputLine(randomBinary(42))
        linesPushed += 1
        if (linesPushed >= 10) {
          clearMatrix()
        }
      }, 55)
      return
    }

    if (command === 'coffee') {
      pushOutputLine("error 418: i'm a teapot.")
      return
    }

    pushOutputLine(`command not found: ${trimmed}. type 'help' for available commands.`)
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    const typed = input.trim()
    // A reminder keeps its capital letters. Commands and names ignore them.
    const rawInput = /^rm\s+add\s/i.test(typed) ? typed : typed.toLowerCase()
    if (!rawInput) return

    if (rawInput === 'clear') {
      setCommandHistory((current) => [...current, rawInput])
      setHistoryCursor(null)
      setInput('')
      await executeCommand(rawInput)
      return
    }

    pushCommandLine(rawInput)
    await executeCommand(rawInput)
    setCommandHistory((current) => [...current, rawInput])
    setHistoryCursor(null)
    setInput('')
  }

  const handleKeyDown = (event) => {
    if (event.key === 'ArrowUp') {
      event.preventDefault()
      if (commandHistory.length === 0) return

      const nextIndex = historyCursor === null ? commandHistory.length - 1 : Math.max(historyCursor - 1, 0)
      setHistoryCursor(nextIndex)
      setInput(commandHistory[nextIndex] || '')
      return
    }

    if (event.key === 'ArrowDown') {
      event.preventDefault()
      if (historyCursor === null) return

      const nextIndex = historyCursor + 1
      if (nextIndex >= commandHistory.length) {
        setHistoryCursor(null)
        setInput('')
        return
      }

      setHistoryCursor(nextIndex)
      setInput(commandHistory[nextIndex] || '')
      return
    }

    if (event.key === 'Enter') {
      event.preventDefault()
      handleSubmit(event)
    }
  }

  return (
    <section ref={shellRef} className="terminal-shell" aria-label="global terminal" onPointerDownCapture={handleTerminalPointerDown} onClick={(event) => event.stopPropagation()}>
      <div className="terminal-header">
        <span className="terminal-title">terminal</span>
        <button type="button" className="terminal-minimize" onClick={onExit}>hide</button>
      </div>

      <form className="terminal-input-row" onSubmit={handleSubmit}>
        <span className="terminal-prompt">{terminalPrompt}</span>
        <div className="typing-caret-field terminal-input-field" data-empty={!input}>
          <input
            ref={inputRef}
            className="terminal-input"
            value={input}
            onChange={(event) => {
              setInput(event.target.value)
              setHistoryCursor(null)
            }}
            onKeyDown={handleKeyDown}
            spellCheck="false"
            autoComplete="off"
            autoCapitalize="none"
            autoCorrect="off"
          />
        </div>
      </form>

      <div className="terminal-output" ref={outputRef}>
        {outputLines.map((line) => (
          <div key={line.id} className={`terminal-line ${line.kind === 'command' ? 'terminal-command-line' : 'terminal-output-line'}`}>
            {line.kind === 'command' ? (
              <>
                <span className="terminal-command-prefix">{getCommandPrefix()}</span>
                <span className="terminal-command-text"> {line.text}</span>
              </>
            ) : (
              line.text
            )}
          </div>
        ))}
      </div>
    </section>
  )
}
