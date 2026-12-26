import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const read = (path) => readFileSync(resolve('src', path), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')

/** Every rule: its selector, its declarations and the @media conditions around it */
function rules(css) {
  const found = []
  const open = []
  let text = ''
  for (const char of css) {
    if (char === '{') {
      const head = text.trim()
      if (!head.startsWith('@')) found.push({ selector: head, body: '', media: open.filter((o) => o.startsWith('@media')) })
      open.push(head)
      text = ''
    } else if (char === '}') {
      if (text.trim()) found.at(-1).body += text
      open.pop()
      text = ''
    } else if (char === ';') {
      if (found.length) found.at(-1).body += `${text};`
      text = ''
    } else {
      text += char
    }
  }
  return found
}

describe('touch screens', () => {
  // On an iPhone a hover style takes the first tap, so a button needs 2 taps, and the style then stays on
  it.each(['index.css', 'admin/admin.css'])('%s keeps hover styles to devices that hover', (path) => {
    const outside = rules(read(path))
      .filter(({ selector, media }) => selector.includes(':hover') && !media.some((m) => m.includes('(hover: hover)')))
      .map(({ selector }) => selector)

    expect(outside).toEqual([])
  })

  it('keeps the terminal and the prompt text at 16px, or an iPhone zooms the page in', () => {
    const all = rules(read('index.css'))
    const size = (selector, media) => all.find((r) => r.selector === selector && media === r.media.join())?.body

    expect(size('.terminal-input', '')).toContain('font-size: 16px')
    expect(size('.prompt-editor-textarea', '@media (max-width: 679px), (pointer: coarse)')).toContain('font-size: 16px')
  })

  // 100vh on an iPhone counts the space behind the address bar, so the page stays scrolled after the keyboard closes
  it.each(['index.css', 'pages/LoginPage.jsx', 'pages/JoinSharedLabelPage.jsx', 'pages/SharingOffPage.jsx'])('%s sizes pages with dvh', (path) => {
    expect(read(path).replace(/\.fullscreen-loading \{[^}]*\}/, '')).not.toMatch(/height: '?(calc\()?100vh/)
  })

  it('leaves the safe areas of a phone on its side to the browser', () => {
    expect(readFileSync(resolve('index.html'), 'utf8')).not.toContain('viewport-fit=cover')
  })
})

describe('themes', () => {
  // In Safari every nested element waits for the color of its parent, so the text stayed unreadable for 3 seconds
  it('does not fade the text color of every element', () => {
    const fading = rules(read('index.css')).filter(({ selector, body }) => selector.startsWith('*') && /transition:[^;]*[\s,]color\b/.test(body))

    expect(fading).toEqual([])
  })

  it.each(['components/Footer.jsx', 'components/TermsAgreementModal.jsx'])('%s has no white text, which a light theme hides', (path) => {
    expect(read(path)).not.toMatch(/color: '?(white|#fff)/i)
  })

  it('colors the legal links of the register form', () => {
    expect(rules(read('index.css')).find((r) => r.selector === '.auth-page a')?.body).toContain('color: var(--text-primary)')
  })

  it('takes the color of a favorite from the theme', () => {
    expect(read('index.css')).toContain('--color-accent: var(--text-primary)')
  })
})
