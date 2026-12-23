import { useEffect, useRef } from 'react'

/**
 * Dialog focus and keyboard handling.
 *
 * On mount: remembers the focused element, focuses the dialog box.
 * On unmount: removes the Escape listener and focuses the remembered element.
 * Escape calls onClose when closeOnEscape is true and onClose is given.
 *
 * Focus is handled only on mount and unmount. The latest onClose and
 * closeOnEscape are read through a ref, so a parent that passes a new
 * callback on each render does not move focus.
 */
export function useDialog(ref, { onClose, closeOnEscape = true } = {}) {
  const latest = useRef({ onClose, closeOnEscape })

  useEffect(() => {
    latest.current = { onClose, closeOnEscape }
  })

  useEffect(() => {
    const opener = document.activeElement
    ref.current?.focus()

    const handleKeyDown = (event) => {
      const current = latest.current
      if (event.key === 'Escape' && current.closeOnEscape && current.onClose) {
        current.onClose()
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      opener?.focus?.()
    }
  }, [ref])
}
