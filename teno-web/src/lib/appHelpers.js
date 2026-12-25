export const normalizeText = (value) => (value || '').trim().toLowerCase()

export const toTimestamp = (value) => {
  if (!value) return 0
  if (typeof value.toMillis === 'function') return value.toMillis()
  if (typeof value === 'number') return value
  const parsed = new Date(value).getTime()
  return Number.isFinite(parsed) ? parsed : 0
}

export const sortLinks = (items) => [...items].sort((a, b) => {
  if (a.isFavorite && !b.isFavorite) return -1
  if (!a.isFavorite && b.isFavorite) return 1
  return toTimestamp(a.createdAt) - toTimestamp(b.createdAt)
})

export const sortCartItems = (items) => [...items].sort((a, b) => toTimestamp(a.createdAt) - toTimestamp(b.createdAt))
export const sortReminders = (items) => [...items].sort((a, b) => toTimestamp(b.createdAt) - toTimestamp(a.createdAt))

export const formatTimerMs = (ms) => {
  const totalSeconds = Math.floor(Math.max(0, ms) / 1000)
  const hours = Math.floor(totalSeconds / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  const seconds = totalSeconds % 60
  const hundredths = Math.floor((Math.max(0, ms) % 1000) / 10)
  return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}.${hundredths.toString().padStart(2, '0')}`
}

/** A clock time in the device's time zone, with the date when it is not today. */
export const formatClock = (ms, now = Date.now()) => {
  const date = new Date(ms)
  const time = date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  if (date.toDateString() === new Date(now).toDateString()) return time
  return `${date.toLocaleDateString([], { month: 'short', day: 'numeric' })}, ${time}`
}
