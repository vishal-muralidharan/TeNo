// Sound and browser notifications for alerts. Every function is safe to call where the
// browser lacks the feature or blocks it: the on-screen message is always shown by the app.

let audioContext = null

function getAudioContext() {
  if (audioContext) return audioContext
  const Context = window.AudioContext || window.webkitAudioContext
  if (!Context) return null
  audioContext = new Context()
  return audioContext
}

/** Call from a click or key press: browsers only allow sound after one. */
export function primeAlertSound() {
  try {
    const context = getAudioContext()
    if (context?.state === 'suspended') context.resume()?.catch?.(() => {})
  } catch { /* no sound available */ }
}

function beep(context) {
  for (const offset of [0, 0.3, 0.6]) {
    const start = context.currentTime + offset
    const tone = context.createOscillator()
    const volume = context.createGain()
    tone.frequency.value = 880
    volume.gain.setValueAtTime(0.2, start)
    volume.gain.exponentialRampToValueAtTime(0.001, start + 0.2)
    tone.connect(volume).connect(context.destination)
    tone.start(start)
    tone.stop(start + 0.2)
  }
}

/** Three short beeps, or silence when the browser blocks sound. */
export async function playAlertSound() {
  try {
    const context = getAudioContext()
    if (!context) return
    if (context.state !== 'running') {
      // A blocked browser may resume only at the next click. By then the beep is out of date.
      const asked = Date.now()
      await context.resume()
      if (Date.now() - asked > 2000) return
    }
    beep(context)
  } catch { /* no sound available */ }
}

/** 'unsupported', 'default', 'granted' or 'denied'. */
export function notificationStatus() {
  return typeof window.Notification === 'undefined' ? 'unsupported' : window.Notification.permission
}

/** Asks for permission. Call it from a click only. */
export async function requestNotifications() {
  if (notificationStatus() === 'unsupported') return 'unsupported'
  try {
    return await window.Notification.requestPermission()
  } catch {
    return notificationStatus()
  }
}

/** Returns false when the notification was not shown. Chrome on Android throws on the constructor. */
export function showNotification(title, body, tag) {
  if (notificationStatus() !== 'granted') return false
  try {
    const notification = new window.Notification(title, { body, tag })
    notification.onclick = () => window.focus()
    return true
  } catch {
    return false
  }
}

/**
 * Runs `notify` in one tab only when several tabs reach the same moment together.
 * The lock is held for a few seconds, so a tab that is slightly behind stays quiet too.
 */
export function alertOnce(key, notify) {
  if (!navigator.locks?.request) {
    notify()
    return
  }
  navigator.locks.request(`teno-alert-${key}`, { ifAvailable: true }, (lock) => {
    if (!lock) return undefined
    notify()
    return new Promise((resolve) => setTimeout(resolve, 5000))
  }).catch(() => {})
}
