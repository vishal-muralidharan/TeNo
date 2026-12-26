import { toMs } from './linkOrder'
import { formatClock } from './appHelpers'

// Due dates are typed as text, in the time zone of the device. An empty time means 09:00.
const DEFAULT_HOUR = 9
const pad = (number) => String(number).padStart(2, '0')

const toFields = (date) => ({
  date: `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`,
  time: `${pad(date.getHours())}:${pad(date.getMinutes())}`,
})

export const NO_DUE = { date: '', time: '' }

/** The two text fields for a saved due date. */
export function dueFields(dueAt) {
  const ms = toMs(dueAt)
  return ms ? toFields(new Date(ms)) : NO_DUE
}

/** Fields for a quick pick: 'today' is the next full hour, the others are at 09:00. */
export function quickDue(pick, now = new Date()) {
  const date = new Date(now)
  if (pick === 'today') {
    date.setHours(now.getHours() + 1, 0, 0, 0)
    if (date.getDate() !== now.getDate()) {
      date.setTime(now.getTime())
      date.setHours(23, 59, 0, 0)
    }
    return toFields(date)
  }
  date.setDate(date.getDate() + (pick === 'tomorrow' ? 1 : 7))
  date.setHours(DEFAULT_HOUR, 0, 0, 0)
  return toFields(date)
}

/** Adds the dashes while the digits of a date are typed: a number keypad has none. Other text stays as it is. */
export const withDashes = (text) => text.replace(/^(\d{4})(\d)/, '$1-$2').replace(/^(\d{4}-\d{2})(\d)/, '$1-$2')

/** Adds the colon to a time. A first digit from 3 to 9 is the whole hour, so "930" is 9:30. */
export const withColon = (text) => text.replace(/^([3-9]|\d{2})(\d)/, '$1:$2')

function parseTime(text) {
  if (!text) return [DEFAULT_HOUR, 0]
  const match = /^(\d{1,2})(?::(\d{2}))?\s*(am|pm)?$/i.exec(text)
  if (!match) return null
  let hours = Number(match[1])
  const minutes = Number(match[2] || 0)
  const half = match[3]?.toLowerCase()
  if (minutes > 59 || hours > 23 || (half && (hours < 1 || hours > 12))) return null
  if (half) hours = (hours % 12) + (half === 'pm' ? 12 : 0)
  return [hours, minutes]
}

/** { ok, dueAt } where dueAt is a Date, or null when both fields are empty. Not ok when a field is wrong. */
export function parseDue({ date, time }) {
  const dateText = date.trim()
  const timeText = time.trim()
  if (!dateText && !timeText) return { ok: true, dueAt: null }

  const match = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(dateText)
  const clock = parseTime(timeText)
  if (!match || !clock) return { ok: false }

  const [year, month, day] = match.slice(1).map(Number)
  const dueAt = new Date(year, month - 1, day, ...clock)
  // The Date constructor turns 30 February into 1 March
  const exists = year >= 1970 && dueAt.getMonth() === month - 1 && dueAt.getDate() === day
  return exists ? { ok: true, dueAt } : { ok: false }
}

/** 'overdue', 'today', 'later', or null without a due date. */
export function dueStatus(dueAt, now = Date.now()) {
  const ms = toMs(dueAt)
  if (!ms) return null
  if (ms <= now) return 'overdue'
  return new Date(ms).toDateString() === new Date(now).toDateString() ? 'today' : 'later'
}

/** The due date in words, for example "overdue: Mar 3, 09:00". `words` comes from uiConfig. */
export function dueText(dueAt, words, now = Date.now()) {
  const status = dueStatus(dueAt, now)
  return status && words[status].replace('{when}', formatClock(toMs(dueAt), now))
}
