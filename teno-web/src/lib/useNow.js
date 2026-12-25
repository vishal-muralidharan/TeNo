import { useEffect, useState } from 'react'

/** The current time, refreshed every 30 seconds, for text that depends on it. */
export function useNow() {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const intervalId = setInterval(() => setNow(Date.now()), 30 * 1000)
    return () => clearInterval(intervalId)
  }, [])
  return now
}
