import { useCallback, useEffect, useRef, useState } from 'react'
import { formatTimerMs } from './appHelpers'
import { alertOnce, playAlertSound, primeAlertSound, showNotification } from './notify'

export const TIMER_KEY = 'teno_timer'

const IDLE = {
  state: 'idle',
  mode: 'stopwatch',
  startTime: null,
  accumulatedMs: 0,
  targetDuration: 0,
  // Set when a countdown ends: { at, closed }. Shared by open tabs, never shown again after a reload.
  finished: null,
}

const isAmount = (value) => Number.isFinite(value) && value >= 0

/** The timer saved for this user, or null when there is none or it is damaged. */
export function parseTimer(raw, uid) {
  try {
    const saved = JSON.parse(raw)
    if (!saved || saved.uid !== uid) return null
    const { state, mode, startTime, accumulatedMs, targetDuration, finished } = saved
    if (!['idle', 'running', 'paused'].includes(state)) return null
    if (!['stopwatch', 'countdown'].includes(mode)) return null
    if (!isAmount(accumulatedMs) || !isAmount(targetDuration)) return null
    if (state === 'running' && !isAmount(startTime)) return null
    if (state !== 'idle' && mode === 'countdown' && targetDuration === 0) return null
    return {
      state,
      mode,
      startTime: state === 'running' ? startTime : null,
      accumulatedMs,
      targetDuration,
      finished: finished && isAmount(finished.at) ? { at: finished.at, closed: finished.closed === true } : null,
    }
  } catch {
    return null
  }
}

/** Time to show: what is left of a countdown, or what has passed on a stopwatch. */
export function displayMs(timer, now) {
  const running = timer.state === 'running' ? Math.max(0, now - timer.startTime) : 0
  const elapsed = timer.accumulatedMs + running
  return timer.mode === 'countdown' ? Math.max(0, timer.targetDuration - elapsed) : elapsed
}

const isOver = (timer, now) => timer.state === 'running' && timer.mode === 'countdown' && displayMs(timer, now) === 0

const finish = (timer, closed) => ({
  ...IDLE,
  finished: { at: timer.startTime + timer.targetDuration - timer.accumulatedMs, closed },
})

function readRaw() {
  try {
    return localStorage.getItem(TIMER_KEY)
  } catch {
    return null
  }
}

/**
 * The stopwatch and countdown. It is saved in this browser, so it survives a reload,
 * and open tabs follow each other. `fastTick` is for when the digits are on screen.
 */
export function useTimer({ uid, enabled = true, fastTick = false }) {
  const [timer, setTimer] = useState(IDLE)
  const [timerInputMinutes, setTimerInputMinutes] = useState(0)
  const [timerDisplayMs, setTimerDisplayMs] = useState(0)
  const lastUid = useRef(null)

  const save = useCallback((next) => {
    setTimer(next)
    if (!uid) return
    try {
      localStorage.setItem(TIMER_KEY, JSON.stringify({ uid, ...next }))
    } catch { /* private mode or full: the timer still runs, it just does not survive a reload */ }
  }, [uid])

  // Load at sign-in, clear at sign-out. `uid` is also empty before sign-in is known.
  useEffect(() => {
    const previous = lastUid.current
    lastUid.current = uid
    if (previous === uid) return
    if (!uid) {
      if (!previous) return
      try {
        localStorage.removeItem(TIMER_KEY)
      } catch { /* nothing was saved */ }
      setTimer(IDLE)
      setTimerInputMinutes(0)
      return
    }
    const saved = parseTimer(readRaw(), uid)
    if (!saved) {
      setTimer(IDLE)
    } else if (isOver(saved, Date.now())) {
      save(finish(saved, true))
    } else {
      setTimer({ ...saved, finished: null })
    }
  }, [uid, save])

  useEffect(() => {
    if (!uid) return undefined
    const follow = (event) => {
      if (event.key === TIMER_KEY) setTimer(parseTimer(event.newValue, uid) || IDLE)
    }
    window.addEventListener('storage', follow)
    return () => window.removeEventListener('storage', follow)
  }, [uid])

  useEffect(() => {
    if (!enabled) return undefined

    const tick = () => {
      const now = Date.now()
      if (!isOver(timer, now)) {
        setTimerDisplayMs(displayMs(timer, now))
        return
      }
      // Another tab may have ended or changed this countdown already. Then follow it quietly.
      const saved = parseTimer(readRaw(), uid)
      if (saved && !(saved.state === 'running' && saved.startTime === timer.startTime)) {
        setTimer(saved)
        return
      }
      save(finish(timer, false))
      alertOnce(`timer-${timer.startTime}`, () => {
        playAlertSound()
        showNotification('TeNo', 'Countdown finished.', 'teno-timer')
      })
    }

    tick()
    const intervalId = setInterval(tick, fastTick ? 40 : 1000)
    return () => clearInterval(intervalId)
  }, [timer, uid, enabled, fastTick, save])

  const startTimerCountdown = (minutes) => {
    const parsedMinutes = Number(minutes)
    if (!Number.isFinite(parsedMinutes) || parsedMinutes <= 0) {
      return { ok: false, message: 'invalid timer value.' }
    }
    primeAlertSound()
    save({ ...IDLE, state: 'running', mode: 'countdown', startTime: Date.now(), targetDuration: parsedMinutes * 60 * 1000 })
    setTimerInputMinutes(0)
    return { ok: true, message: `timer started for ${parsedMinutes} minute${parsedMinutes === 1 ? '' : 's'}.` }
  }

  const stopTimer = () => {
    save(IDLE)
    setTimerInputMinutes(0)
    return { ok: true, message: 'timer stopped.' }
  }

  const handleTimerStart = () => {
    primeAlertSound()
    if (timer.state === 'idle') {
      const minutes = Number(timerInputMinutes)
      const countdown = minutes > 0 ? { mode: 'countdown', targetDuration: minutes * 60 * 1000 } : {}
      save({ ...IDLE, ...countdown, state: 'running', startTime: Date.now() })
      setTimerInputMinutes(0)
      return
    }
    save({ ...timer, state: 'running', startTime: Date.now() })
  }

  const handleTimerPause = () => {
    if (timer.state !== 'running') return
    save({
      ...timer,
      state: 'paused',
      startTime: null,
      accumulatedMs: timer.accumulatedMs + Math.max(0, Date.now() - timer.startTime),
    })
  }

  const getTimerStatus = () => (timer.state === 'idle'
    ? 'timer inactive.'
    : `${timer.mode} ${timer.state}: ${formatTimerMs(timerDisplayMs)}`)

  return {
    finished: timer.finished,
    dismissFinished: () => save({ ...timer, finished: null }),
    timerApi: {
      timerState: timer.state,
      timerMode: timer.mode,
      timerDisplayMs,
      timerInputMinutes,
      setTimerInputMinutes,
      handleTimerStart,
      handleTimerPause,
      handleTimerStop: () => { stopTimer() },
      startTimerCountdown,
      stopTimer,
      getTimerStatus,
      formatTimerMs,
    },
  }
}
