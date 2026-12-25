import { describe, it, expect, vi, afterEach } from 'vitest'
import { fillVariables, findVariables } from '../../src/lib/promptVariables'
import { copyText } from '../../src/lib/copyText'

describe('findVariables', () => {
  it.each([
    ['no variables', 'plain text', []],
    ['one', 'About {{topic}}.', ['topic']],
    ['order and repeats', '{{b}} {{a}} {{b}} {{ B }}', ['b', 'a']],
    ['spaces, digits and symbols', '{{ first name }} {{2nd}} {{a_b-c.d}}', ['first name', '2nd', 'a_b-c.d']],
    ['other scripts', '{{größe}} {{विषय}} {{主题}}', ['größe', 'विषय', '主题']],
    ['next to each other', '{{a}}{{b}}', ['a', 'b']],
    ['empty text', '', []],
    ['missing text', undefined, []],
  ])('%s', (_name, text, names) => expect(findVariables(text)).toEqual(names))

  it.each(['{{}}', '{{ }}', '{{a', 'a}}', '{a}', '{{{a}}}', '{{a}}}', '{{a\nb}}', '{{a{b}}', "style={{ color: 'red' }}", '{{#if x}}', '{{/if}}', `{{${'a'.repeat(61)}}}`])(
    '%j stays plain text', (text) => {
      expect(findVariables(text)).toEqual([])
      expect(fillVariables(text, { a: 'X' })).toBe(text)
    })
})

describe('fillVariables', () => {
  it('fills every place of a variable', () => {
    expect(fillVariables('{{Topic}} and {{ topic }}', { Topic: 'tea' })).toBe('tea and tea')
  })
  it.each(["$& $1 $' $$", '<b>&amp;</b>', 'line 1\nline 2\r\n', '  spaces  ', '\\n "quoted"', '🍵'])('inserts %j exactly as typed', (value) => {
    expect(fillVariables('[{{x}}]', { x: value })).toBe(`[${value}]`)
  })
  it('does not fill a placeholder that comes from a value', () => {
    expect(fillVariables('{{a}} {{b}}', { a: '{{b}}', b: 'B' })).toBe('{{b}} B')
  })
  it('leaves blank and unknown placeholders in place', () => {
    expect(fillVariables('{{a}} {{ b }} {{constructor}}', { a: ' \n', c: 'C' })).toBe('{{a}} {{ b }} {{constructor}}')
  })
})

describe('copyText without the clipboard API', () => {
  afterEach(() => { delete document.execCommand; vi.unstubAllGlobals() })
  const setup = (answer) => {
    vi.stubGlobal('navigator', {})
    document.execCommand = vi.fn(() => answer)
  }
  it('uses the old way and cleans up', async () => {
    setup(true)
    await copyText('hi')
    expect(document.execCommand).toHaveBeenCalledWith('copy')
    expect(document.querySelector('textarea')).toBeNull()
  })
  it('throws when the browser refuses', async () => {
    setup(false)
    await expect(copyText('hi')).rejects.toThrow()
    expect(document.querySelector('textarea')).toBeNull()
  })
})
