import { toMs } from './linkOrder'
import { isSafeHttpUrl } from './url'
import { urlKey } from './urlKey'
import { MAX_PRICE } from './cart'
import { getPromptCurrentContent, getPromptVersions } from './db'

export const MAX_IMPORT_BYTES = 5 * 1024 * 1024
export const KINDS = ['links', 'cart', 'reminders', 'prompts']

// The limits in firestore.rules. Reminders have none there, so theirs only keeps a document small.
const LIMITS = { nickname: 200, title: 200, description: 1000, label: 100, content: 100000, text: 10000, price: MAX_PRICE }
const MAX_URL = 2048
const MAX_VERSIONS = 200
const MAX_PROMPT_BYTES = 1000000 // Firestore refuses documents over 1 MiB

/** `code` is a key of ui.import.errors. */
export class ImportError extends Error {
  constructor(code) {
    super(code)
    this.code = code
  }
}

const textOf = (value) => (typeof value === 'string' ? value.trim() : '')
// The rules need a plain "https://" at the start and no line break inside
const webUrl = (value) => {
  const text = textOf(value)
  if (!isSafeHttpUrl(text)) return ''
  const url = /^https?:\/\/\S+$/.test(text) ? text : new URL(text).href
  return url.length <= MAX_URL ? url : ''
}
const isObject = (value) => Boolean(value) && typeof value === 'object' && !Array.isArray(value)

// An export holds plain { seconds, nanoseconds }. toMs() leaves the nanoseconds out.
const exactMs = (value) => {
  if (value instanceof Date) return value.getTime()
  const isPlain = isObject(value) && typeof value.toMillis !== 'function'
  return toMs(value) + (isPlain && Number.isFinite(value.nanoseconds) ? Math.floor(value.nanoseconds / 1e6) : 0)
}

/** Builds clean items from raw ones. Only known fields get through, and long text is shortened and counted. */
function makeCleaner() {
  const start = Date.now()
  let made = 0
  const cleaner = { shortened: 0 }

  const clip = (value, field) => {
    if (value.length <= LIMITS[field]) return value
    cleaner.shortened += 1
    // Never cut an emoji in half
    return value.slice(0, LIMITS[field]).replace(/[\uD800-\uDBFF]$/, '')
  }
  const date = (value) => {
    const ms = exactMs(value)
    return Number.isFinite(ms) && ms > 0 && !Number.isNaN(new Date(ms).getTime()) ? new Date(ms) : null
  }
  const dates = (raw, fields) => Object.fromEntries(fields.map((field) => [field, date(raw[field])]).filter(([, value]) => value))
  // Items without a date keep the order of the file
  const created = (raw) => date(raw.createdAt) || new Date(start + made++)

  cleaner.link = (raw) => {
    const url = webUrl(raw.url)
    if (!url) return null
    const domain = new URL(url).hostname
    const altUrl = webUrl(raw.altUrl)
    return {
      url,
      ...(altUrl ? { altUrl, altDomain: new URL(altUrl).hostname } : {}),
      nickname: clip(textOf(raw.nickname) || textOf(raw.title) || domain, 'nickname'),
      description: clip(textOf(raw.description), 'description'),
      label: clip(textOf(raw.label).toLowerCase(), 'label'),
      domain,
      isFavorite: raw.isFavorite === true,
      ...(Number.isFinite(raw.sortKey) ? { sortKey: raw.sortKey } : {}),
      ...(Number.isInteger(raw.clickCount) && raw.clickCount > 0 ? { clickCount: raw.clickCount } : {}),
      ...dates(raw, ['favoritedAt', 'lastClickedAt']),
      createdAt: created(raw),
    }
  }

  cleaner.cartItem = (raw) => {
    const item = cleaner.link(raw)
    const price = clip(Number.isFinite(raw.price) ? String(raw.price) : textOf(raw.price), 'price')
    return item && { ...item, ...(price ? { price } : {}), ...dates(raw, ['boughtAt']) }
  }

  cleaner.reminder = (raw) => {
    const text = textOf(raw.text)
    if (!text) return null
    return {
      text: clip(text, 'text'),
      label: clip(textOf(raw.label).toLowerCase(), 'label'),
      ...dates(raw, ['dueAt', 'completedAt']),
      createdAt: created(raw),
    }
  }

  cleaner.prompt = (raw) => {
    const ids = new Set()
    const versions = getPromptVersions(raw)
      .filter((version) => isObject(version) && typeof version.id === 'string' && typeof version.content === 'string')
      .filter(({ id }) => !ids.has(id) && ids.add(id))
      .slice(-MAX_VERSIONS)
      .map((version) => ({ id: version.id, content: clip(version.content, 'content'), createdAt: date(version.createdAt) || date(raw.createdAt) || new Date(start) }))
    const current = versions.find(({ id }) => id === raw.currentVersionId) || versions.at(-1)
    const title = textOf(raw.title)
    if (!title || !current?.content.trim()) return null
    const prompt = {
      title: clip(title, 'title'),
      content: current.content,
      label: clip(textOf(raw.label).toLowerCase(), 'label'),
      currentVersionId: current.id,
      versions,
      createdAt: created(raw),
    }
    return new Blob([JSON.stringify(prompt)]).size <= MAX_PROMPT_BYTES ? prompt : null
  }

  return cleaner
}

function readExport(text, clean) {
  let data
  try {
    data = JSON.parse(text)
  } catch {
    throw new ImportError('damaged')
  }
  const lists = ['saved_links', 'links', 'cart_items', 'shared_cart_items', 'reminders', 'shared_reminders', 'prompts']
  if (!isObject(data) || !lists.some((name) => Array.isArray(data[name]))) throw new ImportError('unknown')

  const read = (make, ...names) => names
    .flatMap((name) => (Array.isArray(data[name]) ? data[name] : []))
    .map((raw) => (isObject(raw) ? make(raw) : null))
  return {
    // The export keeps links in one or the other list, depending on the database layout
    links: read(clean.link, 'saved_links', 'links'),
    cart: read(clean.cartItem, 'cart_items', 'shared_cart_items'),
    reminders: read(clean.reminder, 'reminders', 'shared_reminders'),
    prompts: read(clean.prompt, 'prompts'),
  }
}

/** The name of the folder this list belongs to: the heading before it. A folder description puts the list in a <dd>. */
function folderOf(list) {
  const start = list.parentElement?.tagName === 'DD' ? list.parentElement : list
  for (let element = start.previousElementSibling; element; element = element.previousElementSibling) {
    const heading = element.tagName === 'H3' ? element : element.tagName === 'DT' && start !== list && element.querySelector(':scope > h3')
    if (heading) return heading.textContent
  }
  return ''
}

function readBookmarks(text, clean) {
  // DOMParser runs no scripts and loads nothing
  const page = new DOMParser().parseFromString(text, 'text/html')
  const links = [...page.querySelectorAll('dl a[href]')].map((anchor) => clean.link({
    url: anchor.getAttribute('href'),
    nickname: anchor.textContent,
    label: folderOf(anchor.closest('dl')),
    createdAt: Number(anchor.getAttribute('add_date')) * 1000,
  }))
  return { links, cart: [], reminders: [], prompts: [] }
}

/** Reads a bookmarks file or a TeNo export. Items are null where they cannot be imported. Throws ImportError. */
export function readImport(text) {
  const content = text.replace(/^\uFEFF/, '').trim()
  if (!content) throw new ImportError('empty')

  const clean = makeCleaner()
  const isBookmarks = /<!doctype netscape-bookmark-file/i.test(content.slice(0, 1000)) || /<dl[\s>][\s\S]*<a\s/i.test(content)
  let items
  if (/^[{[]/.test(content)) items = readExport(content, clean)
  else if (isBookmarks) items = readBookmarks(content, clean)
  else throw new ImportError('unknown')

  if (KINDS.every((kind) => items[kind].length === 0)) throw new ImportError('nothing')
  return { items, shortened: clean.shortened }
}

// The same text can be done once and still to do again
const reminderKey = ({ text, label, dueAt, completedAt }) => JSON.stringify([textOf(text).toLowerCase(), textOf(label).toLowerCase(), exactMs(dueAt), Boolean(completedAt)])
// The same goes for something bought once and in the cart again
const cartKey = ({ url, boughtAt }) => JSON.stringify([urlKey(url), Boolean(boughtAt)])
const promptKey = (title, content) => JSON.stringify([textOf(title).toLowerCase(), textOf(content)])

// keys: what an item counts as. A saved prompt counts as each of its versions, so an older export adds no copy.
const IDENTITY = {
  links: { key: ({ url }) => urlKey(url), keys: ({ url }) => [urlKey(url)] },
  cart: { key: cartKey, keys: (item) => [cartKey(item)] },
  reminders: { key: reminderKey, keys: (item) => [reminderKey(item)] },
  prompts: {
    key: ({ title, content }) => promptKey(title, content),
    keys: (prompt) => [getPromptCurrentContent(prompt), ...getPromptVersions(prompt).map(({ content }) => content)].map((content) => promptKey(prompt.title, content)),
  },
}

/** Compares a file with what is already saved: { fresh: items to save, counts: { kind: { fresh, duplicate, skipped } } }. */
export function planImport(items, existing) {
  const fresh = {}
  const counts = {}
  for (const kind of KINDS) {
    const { key, keys } = IDENTITY[kind]
    const seen = new Set(existing[kind].flatMap(keys))
    const usable = items[kind].filter(Boolean)
    fresh[kind] = usable.filter((item) => {
      if (seen.has(key(item))) return false
      keys(item).forEach((value) => seen.add(value))
      return true
    })
    counts[kind] = {
      fresh: fresh[kind].length,
      duplicate: usable.length - fresh[kind].length,
      skipped: items[kind].length - usable.length,
    }
  }
  return { fresh, counts, total: KINDS.reduce((sum, kind) => sum + fresh[kind].length, 0) }
}
