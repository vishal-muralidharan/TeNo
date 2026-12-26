import { describe, it, expect, afterEach } from 'vitest'
import { NO_DUE, dueFields, dueStatus, dueText, parseDue, quickDue, withColon, withDashes } from '../../src/lib/dueDate'

const local = (...parts) => new Date(...parts)
const stamp = (date) => ({ toMillis: () => date.getTime() })
const zone = process.env.TZ
afterEach(() => {
  if (zone === undefined) delete process.env.TZ
  else process.env.TZ = zone
})

describe('parseDue', () => {
  it.each([
    ['2027-03-05', '14:30', local(2027, 2, 5, 14, 30)],
    ['2027-3-5', '9:05', local(2027, 2, 5, 9, 5)],
    [' 2027-03-05 ', '', local(2027, 2, 5, 9, 0)],
    ['2027-03-05', '9', local(2027, 2, 5, 9, 0)],
    ['2027-03-05', '2:15 pm', local(2027, 2, 5, 14, 15)],
    ['2027-03-05', '12am', local(2027, 2, 5, 0, 0)],
    ['2028-02-29', '12:00', local(2028, 1, 29, 12, 0)],
    ['2001-01-01', '00:00', local(2001, 0, 1, 0, 0)],
  ])('reads %j %j', (date, time, expected) => {
    expect(parseDue({ date, time })).toEqual({ ok: true, dueAt: expected })
  })

  it.each([
    ['2027-02-30', ''], ['2027-02-29', ''], ['2027-13-01', ''], ['2027-00-10', ''], ['05/03/2027', ''], ['tomorrow', ''],
    ['0027-03-05', ''], ['2027-03-05', '24:00'], ['2027-03-05', '10:60'], ['2027-03-05', '13pm'], ['2027-03-05', 'noon'], ['', '10:00'],
  ])('refuses %j %j', (date, time) => {
    expect(parseDue({ date, time }).ok).toBe(false)
  })

  it('gives no date for empty fields', () => {
    expect(parseDue(NO_DUE)).toEqual({ ok: true, dueAt: null })
  })
})

/** Types a text key by key, as a controlled field sees it */
const typed = (text, format) => [...text].reduce((value, key) => format(value + key), '')
/** Every value a field shows while it is emptied with the delete key */
const emptied = (value, format) => { for (let i = 0; i < 20 && value; i += 1) value = format(value.slice(0, -1)); return value }

describe('typing on a number keypad', () => {
  it.each([
    ['20310402', '2031-04-02'], ['2031-04-02', '2031-04-02'], ['2031-4-2', '2031-4-2'], ['soon', 'soon'],
  ])('a date typed as %j becomes %j', (keys, expected) => {
    expect(typed(keys, withDashes)).toBe(expected)
    expect(withDashes(keys)).toBe(expected)
  })

  it.each([
    ['1430', '14:30'], ['0905', '09:05'], ['930', '9:30'], ['8:00', '8:00'], ['14:30', '14:30'], ['9', '9'], ['2pm', '2pm'], ['2:15 pm', '2:15 pm'], ['12am', '12am'],
  ])('a time typed as %j becomes %j', (keys, expected) => {
    expect(typed(keys, withColon)).toBe(expected)
  })

  it('the delete key gets past the dashes and the colon', () => {
    expect(emptied('2031-04-02', withDashes)).toBe('')
    expect(emptied('14:30', withColon)).toBe('')
    expect(emptied('9:30', withColon)).toBe('')
  })
})

describe('quickDue', () => {
  const now = local(2027, 11, 31, 14, 20)
  it('picks the next full hour, tomorrow and a week from now', () => {
    expect(quickDue('today', now)).toEqual({ date: '2027-12-31', time: '15:00' })
    expect(quickDue('tomorrow', now)).toEqual({ date: '2028-01-01', time: '09:00' })
    expect(quickDue('nextWeek', now)).toEqual({ date: '2028-01-07', time: '09:00' })
  })
  it('stays on today late in the evening', () => {
    expect(quickDue('today', local(2027, 5, 1, 23, 10))).toEqual({ date: '2027-06-01', time: '23:59' })
  })
})

it('uses the time zone of the device', () => {
  process.env.TZ = 'America/New_York'
  const { dueAt } = parseDue({ date: '2027-01-05', time: '09:00' })
  expect(dueAt.toISOString()).toBe('2027-01-05T14:00:00.000Z')

  process.env.TZ = 'Asia/Tokyo'
  expect(dueFields(stamp(dueAt))).toEqual({ date: '2027-01-05', time: '23:00' })
  expect(parseDue({ date: '2027-01-05', time: '09:00' }).dueAt.toISOString()).toBe('2027-01-05T00:00:00.000Z')
})

describe('status', () => {
  const now = local(2027, 2, 5, 12, 0).getTime()
  const words = { overdue: 'overdue: {when}', today: 'due today: {when}', later: 'due: {when}' }
  it.each([
    [local(2027, 2, 5, 11, 59), 'overdue'],
    [local(2027, 2, 5, 12, 0), 'overdue'],
    [local(2027, 2, 5, 18, 0), 'today'],
    [local(2027, 2, 6, 0, 0), 'later'],
  ])('of %s is %s, and says so in words', (date, status) => {
    expect(dueStatus(stamp(date), now)).toBe(status)
    expect(dueText(stamp(date), words, now)).toContain(words[status].replace('{when}', ''))
  })
  it.each([undefined, null, 'nonsense'])('is nothing for %j', (dueAt) => {
    expect(dueStatus(dueAt, now)).toBeNull()
    expect(dueText(dueAt, words, now)).toBeNull()
    expect(dueFields(dueAt)).toEqual(NO_DUE)
  })
})
