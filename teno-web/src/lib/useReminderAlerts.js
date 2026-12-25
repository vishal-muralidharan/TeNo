import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { toMs } from './linkOrder'
import { alertOnce, playAlertSound, showNotification } from './notify'

export const REMINDER_ALERTS_KEY = 'teno_reminder_alerts'
const MAX_WAIT = 30 * 1000

// Both maps hold { [reminderId]: due time in ms }. A changed due time does not match, so it alerts again.
// `alerted`: already announced on this device. `open`: announced and not dismissed yet.
const NOTHING = { alerted: {}, open: {} }
const isMap = (value) => Boolean(value) && typeof value === 'object' && !Array.isArray(value)

function parse(raw, uid) {
  try {
    const saved = JSON.parse(raw)
    if (saved?.uid === uid && isMap(saved.alerted) && isMap(saved.open)) return { alerted: saved.alerted, open: saved.open }
  } catch { /* damaged data counts as none */ }
  return null
}

function read(uid) {
  try {
    return parse(localStorage.getItem(REMINDER_ALERTS_KEY), uid)
  } catch {
    return null
  }
}

/**
 * Announces reminders when they become due, once per due time on this device, while the app is open.
 * Reminders that are due together give one message. `words` comes from uiConfig.
 * Returns the message on screen as { text, dismiss }, or null.
 */
export function useReminderAlerts({ uid, reminders, words, enabled = true }) {
  const [state, setState] = useState(NOTHING)
  // Used when the browser refuses to save
  const memory = useRef(NOTHING)

  const save = useCallback((next) => {
    memory.current = next
    setState(next)
    try {
      localStorage.setItem(REMINDER_ALERTS_KEY, JSON.stringify({ uid, ...next }))
    } catch { /* memory still holds it until the page closes */ }
  }, [uid])

  useEffect(() => {
    memory.current = (uid && read(uid)) || NOTHING
    setState(memory.current)
    if (!uid) return undefined
    const follow = (event) => {
      if (event.key !== REMINDER_ALERTS_KEY) return
      memory.current = parse(event.newValue, uid) || NOTHING
      setState(memory.current)
    }
    window.addEventListener('storage', follow)
    return () => window.removeEventListener('storage', follow)
  }, [uid])

  const describe = useCallback((due) => (due.length === 1
    ? words.one.replace('{text}', () => due[0].text.slice(0, 120))
    : words.many.replace('{n}', due.length)), [words])

  // `words` can be a new object on every render. The ref keeps that from restarting the check below.
  const describeRef = useRef(describe)
  useEffect(() => { describeRef.current = describe }, [describe])

  useEffect(() => {
    if (!uid || !enabled) return undefined
    let timeoutId

    const check = () => {
      const now = Date.now()
      const { alerted, open } = read(uid) || memory.current
      const dated = reminders.map((reminder) => ({ ...reminder, at: toMs(reminder.dueAt) })).filter(({ at }) => at > 0)
      const due = dated.filter(({ id, at }) => at <= now && alerted[id] !== at)

      if (due.length > 0) {
        const fresh = Object.fromEntries(due.map(({ id, at }) => [id, at]))
        // Forget reminders that are gone, so the list does not grow for ever
        const current = (map) => Object.fromEntries(dated.filter(({ id, at }) => map[id] === at).map(({ id, at }) => [id, at]))
        save({ alerted: { ...current(alerted), ...fresh }, open: { ...current(open), ...fresh } })
        alertOnce(`reminder-${due[0].id}-${due[0].at}`, () => {
          playAlertSound()
          showNotification('TeNo', describeRef.current(due), 'teno-reminders')
        })
      }

      const waits = dated.filter(({ at }) => at > now).map(({ at }) => at - now)
      timeoutId = setTimeout(check, Math.min(MAX_WAIT, ...waits))
    }

    check()
    return () => clearTimeout(timeoutId)
  }, [uid, enabled, reminders, save])

  const shown = useMemo(
    () => (enabled ? reminders.filter(({ id, dueAt }) => state.open[id] && state.open[id] === toMs(dueAt)) : []),
    [enabled, reminders, state],
  )
  if (shown.length === 0) return null
  return { text: describe(shown), dismiss: () => save({ ...memory.current, open: {} }) }
}
