/** Reading bookmark files and TeNo exports, and comparing them with what is saved. */
import { describe, it, expect, vi } from 'vitest'

vi.mock('../../src/firebase', () => ({ auth: {}, db: {} }))

import { ImportError, planImport, readImport } from '../../src/lib/importData'
import { findDuplicate, urlKey } from '../../src/lib/urlKey'

const HEAD = '<!DOCTYPE NETSCAPE-Bookmark-file-1>\n<META HTTP-EQUIV="Content-Type" CONTENT="text/html; charset=UTF-8">\n<TITLE>Bookmarks</TITLE>\n<H1>Bookmarks</H1>\n'
const NOTHING = { links: [], cart: [], reminders: [], prompts: [] }
const readExport = (data) => readImport(JSON.stringify(data))
const firstLink = (raw) => readExport({ links: [{ url: 'https://a.com', nickname: 'a', ...raw }] }).items.links[0]
const codeOf = (text) => {
  try {
    readImport(text)
  } catch (error) {
    expect(error).toBeInstanceOf(ImportError)
    return error.code
  }
  return 'no error'
}

describe('bookmark files', () => {
  const { items } = readImport(`${HEAD}<DL><p>
    <DT><A HREF="https://top.com/" ADD_DATE="1700000000">Top &amp; first</A>
    <DT><H3 ADD_DATE="1" PERSONAL_TOOLBAR_FOLDER="true">Bookmarks Bar</H3>
    <DL><p>
        <DT><A HREF="https://bar.com/a?b=1#c" ICON="data:image/png;base64,AA">Bar</A>
        <DT><H3>Work</H3>
        <DL><p>
            <DT><A HREF="http://work.com">Work</A>
            <DD>A note
            <DT><A HREF="https://unnamed.com/x"></A>
        </DL><p>
        <DT><A HREF="https://after.com">After</A>
    </DL><p>
    <DT><H3>Described</H3>
    <DD>About this folder
    <DL><p>
        <DT><A HREF="https://described.com">Described link</A>
    </DL><p>
    <DT><A HREF="javascript:alert(1)">Script</A>
    <DT><A HREF="place:sort=8">Firefox query</A>
    <DT><A HREF="file:///etc/hosts">File</A>
  </DL><p>`)
  const found = items.links.filter(Boolean)

  it('takes the nearest folder as the label', () => {
    expect(found.map(({ nickname, label }) => [nickname, label])).toEqual([
      ['Top & first', ''], ['Bar', 'bookmarks bar'], ['Work', 'work'], ['unnamed.com', 'work'], ['After', 'bookmarks bar'], ['Described link', 'described'],
    ])
  })
  it('keeps the address and the date', () => {
    expect(found[0]).toMatchObject({ url: 'https://top.com/', domain: 'top.com', isFavorite: false, createdAt: new Date(1700000000000) })
    expect(found[1].url).toBe('https://bar.com/a?b=1#c')
  })
  it('skips addresses that are not http or https', () => {
    expect(items.links.filter((link) => link === null)).toHaveLength(3)
  })
  it('keeps the order of links without a date', () => {
    const times = found.slice(1).map(({ createdAt }) => createdAt.getTime())
    expect(times).toEqual([...times].sort((a, b) => a - b))
    expect(new Set(times).size).toBe(times.length)
  })
})

describe('TeNo exports', () => {
  const at = { seconds: 1700000000, nanoseconds: 0 }
  const date = new Date(1700000000000)

  it('restores links, cart, reminders and prompts with their fields', () => {
    const { items } = readExport({
      profile: { isAdmin: true },
      saved_links: [{ id: 'old', url: 'https://a.com', altUrl: 'https://b.com/x', nickname: 'A', description: 'd', label: 'Work', isFavorite: true, favoritedAt: at, sortKey: 0, clickCount: 3, lastClickedAt: at, createdAt: at, ownerId: 'x', memberUids: ['x', 'y'], labelId: 'team', evil: 1 }],
      links: [{ url: 'https://new.com', createdAt: at }],
      cart_items: [{ url: 'https://shop.com', nickname: 'S', createdAt: at }],
      reminders: [{ text: 'open', dueAt: at, createdAt: at }, { text: 'done', completedAt: at, createdAt: at, label: 'home' }],
      prompts: [{ title: 'P', label: 'ai', currentVersionId: 'v1', versions: [{ id: 'v1', content: 'one', createdAt: at }, { id: 'v2', content: 'two', createdAt: at }], createdAt: at, ownerId: 'x', memberUids: ['x', 'y'], labelId: 'team' }],
    })
    expect(items.links[0]).toEqual({ url: 'https://a.com', altUrl: 'https://b.com/x', altDomain: 'b.com', nickname: 'A', description: 'd', label: 'work', domain: 'a.com', isFavorite: true, favoritedAt: date, sortKey: 0, clickCount: 3, lastClickedAt: date, createdAt: date })
    expect(items.links[1].nickname).toBe('new.com')
    expect(items.cart[0].url).toBe('https://shop.com')
    expect(items.reminders).toEqual([{ text: 'open', label: '', dueAt: date, createdAt: date }, { text: 'done', label: 'home', completedAt: date, createdAt: date }])
    expect(items.prompts[0]).toEqual({ title: 'P', content: 'one', label: 'ai', currentVersionId: 'v1', versions: [{ id: 'v1', content: 'one', createdAt: date }, { id: 'v2', content: 'two', createdAt: date }], createdAt: date })
  })

  it('keeps the price and the bought date of cart items only', () => {
    const { items, shortened } = readExport({
      saved_links: [{ url: 'https://a.com', price: '5', boughtAt: at }],
      cart_items: [{ url: 'https://a.com', price: ' $5 ', boughtAt: at }, { url: 'https://b.com', price: 12.5, boughtAt: null }, { url: 'https://c.com', price: 'x'.repeat(50) }, { url: 'https://d.com', price: {} }, { price: '1' }],
    })
    expect(items.links[0]).not.toHaveProperty('price')
    expect(items.links[0]).not.toHaveProperty('boughtAt')
    expect(items.cart[0]).toMatchObject({ price: '$5', boughtAt: date })
    expect(items.cart[1].price).toBe('12.5')
    expect(items.cart[1]).not.toHaveProperty('boughtAt')
    expect(items.cart[2].price).toHaveLength(40)
    expect(shortened).toBe(1)
    expect(items.cart[3]).not.toHaveProperty('price')
    expect(items.cart[4]).toBeNull()
  })

  it('reads the shared items of an export as well', () => {
    const { items } = readExport({
      shared_cart_items: [{ url: 'https://a.com', labelId: 'team', ownerId: 'x', memberUids: ['x'] }],
      shared_reminders: [{ text: 'call', labelId: 'team', ownerId: 'x', memberUids: ['x'] }],
    })
    expect(items.cart).toHaveLength(1)
    expect(items.reminders).toHaveLength(1)
    for (const item of [...items.cart, ...items.reminders]) {
      expect(item).not.toHaveProperty('labelId')
      expect(item).not.toHaveProperty('memberUids')
    }
  })

  it('keeps the milliseconds of a date', () => {
    expect(firstLink({ createdAt: { seconds: 1700000000, nanoseconds: 123456789 } }).createdAt).toEqual(new Date(1700000000123))
  })

  it('reads an old prompt that has no versions', () => {
    const [prompt] = readExport({ prompts: [{ title: 'P', content: 'text' }] }).items.prompts
    expect(prompt).toMatchObject({ content: 'text', currentVersionId: 'v1' })
    expect(prompt.versions).toHaveLength(1)
  })

  it.each([
    ['links', { url: 'javascript:alert(1)' }], ['links', { url: `https://a.com/${'x'.repeat(2048)}` }], ['links', { url: 5 }], ['links', null], ['links', 'https://a.com'],
    ['cart_items', {}], ['reminders', { text: '  ' }], ['reminders', { text: 1 }],
    ['prompts', { title: 'no content' }], ['prompts', { content: 'no title' }], ['prompts', { title: 't', versions: [null, 4, { id: 'v1' }] }],
    ['prompts', { title: 't', versions: Array.from({ length: 12 }, (_, i) => ({ id: `v${i}`, content: 'x'.repeat(99999) })) }],
  ])('skips unusable %s: %.60j', (list, raw) => {
    const { items } = readExport({ [list]: [raw] })
    expect(Object.values(items).flat()).toEqual([null])
  })

  it('shortens long text and counts it', () => {
    const { items, shortened } = readExport({ links: [{ url: 'https://a.com', nickname: 'n'.repeat(201), description: 'd'.repeat(1001), label: 'l'.repeat(101) }], prompts: [{ title: 't'.repeat(200), content: 'c'.repeat(100001) }] })
    expect([items.links[0].nickname, items.links[0].description, items.links[0].label, items.prompts[0].title, items.prompts[0].content].map((text) => text.length)).toEqual([200, 1000, 100, 200, 100000])
    expect(shortened).toBe(4)
    expect(firstLink({ nickname: 'x'.repeat(199) + '🍵' }).nickname).toBe('x'.repeat(199))
  })

  it('writes addresses the way the database rules want them', () => {
    expect(firstLink({ url: 'HTTPS://A.com/B' }).url).toBe('https://a.com/B')
    expect(firstLink({ url: 'https:a.com' }).url).toBe('https://a.com/')
    expect(firstLink({ url: 'https://a.com/b\nc' }).url).toBe('https://a.com/bc')
    expect(firstLink({ altUrl: 'javascript:alert(1)' })).not.toHaveProperty('altUrl')
  })

  it('ignores damaged dates and numbers', () => {
    const link = firstLink({ createdAt: 'soon', favoritedAt: { seconds: 1e300 }, sortKey: 'x', clickCount: -1 })
    expect(Object.keys(link).sort()).toEqual(['createdAt', 'description', 'domain', 'isFavorite', 'label', 'nickname', 'url'])
    expect(Number.isFinite(link.createdAt.getTime())).toBe(true)
  })
})

describe('files that cannot be imported', () => {
  it.each([
    ['', 'empty'], [' \n', 'empty'], ['\uFEFF', 'empty'], ['{"links": [', 'damaged'], ['[1, 2]', 'unknown'], ['{"a": 1}', 'unknown'], ['{"links": "x"}', 'unknown'],
    ['hello', 'unknown'], ['<html><p>page</p></html>', 'unknown'], ['\u0000\u0001PNG', 'unknown'],
    ['{"links": []}', 'nothing'], [`${HEAD}<DL><p></DL>`, 'nothing'],
  ])('%j: %s', (text, code) => expect(codeOf(text)).toBe(code))
})

describe('planImport', () => {
  const plan = (data, existing = {}) => planImport(readExport(data).items, { ...NOTHING, ...existing })

  it('counts new, duplicate and skipped items', () => {
    const { counts, fresh, total } = plan(
      { links: [{ url: 'https://a.com' }, { url: 'http://www.a.com/' }, { url: 'https://b.com' }, { url: 'ftp://c.com' }] },
      { links: [{ url: 'b.com' }] },
    )
    expect(counts.links).toEqual({ fresh: 1, duplicate: 2, skipped: 1 })
    expect(fresh.links.map(({ url }) => url)).toEqual(['https://a.com'])
    expect(total).toBe(1)
  })
  it('tells something bought from the same thing in the cart again', () => {
    const boughtAt = { seconds: 1700000000, nanoseconds: 0 }
    const saved = { cart: [{ url: 'https://a.com', boughtAt }] }
    expect(plan({ cart_items: [{ url: 'https://a.com' }] }, saved).counts.cart.fresh).toBe(1)
    expect(plan({ cart_items: [{ url: 'https://a.com', boughtAt }] }, saved).counts.cart.duplicate).toBe(1)
  })

  it('compares the cart and the links apart', () => {
    expect(plan({ cart_items: [{ url: 'https://a.com' }] }, { links: [{ url: 'https://a.com' }] }).counts.cart.fresh).toBe(1)
  })
  it('tells reminders apart by text, label and due time', () => {
    const at = { seconds: 1700000000, nanoseconds: 0 }
    const saved = { reminders: [{ text: 'Call', label: '', dueAt: at }] }
    expect(plan({ reminders: [{ text: 'call', dueAt: at }, { text: 'call' }, { text: 'call', label: 'x', dueAt: at }] }, saved).counts.reminders).toEqual({ fresh: 2, duplicate: 1, skipped: 0 })
  })
  it('keeps a done and an open reminder with the same text', () => {
    const at = { seconds: 1700000000, nanoseconds: 0 }
    const file = { reminders: [{ text: 'buy milk', completedAt: at }, { text: 'buy milk' }] }
    expect(plan(file).counts.reminders).toEqual({ fresh: 2, duplicate: 0, skipped: 0 })
    expect(plan(file, file).counts.reminders).toEqual({ fresh: 0, duplicate: 2, skipped: 0 })
  })
  it('counts an older version of a saved prompt as a duplicate', () => {
    const saved = { prompts: [{ title: 'P', currentVersionId: 'v2', versions: [{ id: 'v1', content: 'one' }, { id: 'v2', content: 'two' }] }] }
    expect(plan({ prompts: [{ title: 'p', content: 'one' }, { title: 'p', content: 'three' }] }, saved).counts.prompts).toEqual({ fresh: 1, duplicate: 1, skipped: 0 })
  })
})

describe('urlKey', () => {
  it.each([
    ['https://a.com', 'http://www.a.com/'], ['A.com/x', 'https://a.com/x/'], [' https://a.com?q=1 ', 'a.com/?q=1'],
  ])('%s is the same as %s', (a, b) => expect(urlKey(a)).toBe(urlKey(b)))
  it.each([
    ['https://a.com/x', 'https://a.com/X'], ['https://a.com?q=1', 'https://a.com?q=2'], ['https://a.com', 'https://b.a.com'], ['https://a.com:81', 'https://a.com'], ['https://a.com/#x', 'https://a.com/#y'],
  ])('%s is not the same as %s', (a, b) => expect(urlKey(a)).not.toBe(urlKey(b)))
  it('has no key for text that is no address', () => {
    expect([urlKey(''), urlKey(undefined), urlKey('a b'), urlKey('https://')]).toEqual([null, null, null, null])
    expect(findDuplicate([{ url: '' }, { url: 'not an address' }], 'also not one')).toBeUndefined()
  })
})
