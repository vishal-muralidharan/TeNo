import { useEffect } from 'react'
import { getUiConfig } from '../utils/uiConfig'
import { clearUndo, undoDelete, useUndoMessage } from '../lib/undo'

const SHOWN_MS = 8000
const isTyping = (element) => ['INPUT', 'TEXTAREA', 'SELECT'].includes(element?.tagName) || element?.isContentEditable === true

/** "Deleted, undo?" for 8 seconds after a delete. Shared with the extension. Ctrl+Z or Cmd+Z works too. */
export default function UndoMessage({ uid, styleMode = 'minimal' }) {
  const ui = getUiConfig(styleMode).undo
  const message = useUndoMessage()
  const canUndo = Boolean(message?.restore)

  // Another account must never see or undo this
  useEffect(() => clearUndo, [uid])

  useEffect(() => {
    if (!message) return undefined
    const timeoutId = setTimeout(clearUndo, SHOWN_MS)
    return () => clearTimeout(timeoutId)
  }, [message])

  useEffect(() => {
    if (!canUndo) return undefined
    const handleKeyDown = (event) => {
      const isUndoKey = (event.ctrlKey || event.metaKey) && !event.shiftKey && !event.altKey && event.key.toLowerCase() === 'z'
      if (!isUndoKey || isTyping(event.target)) return
      event.preventDefault()
      undoDelete()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [canUndo])

  const text = message && (message.kind === 'deleted' && message.name === undefined
    ? ui.deletedMany.replace('{n}', message.count)
    : ui[message.kind].replace('{name}', () => message.name))

  // The region is always there: screen readers only announce changes inside one they already know
  return (
    <div className="undo-region" role="status">
      {message && (
        <div className="app-alert">
          <span>{text}</span>
          {canUndo && (
            <button type="button" className="app-alert-dismiss" aria-keyshortcuts="Control+Z Meta+Z" onClick={undoDelete}>{ui.button}</button>
          )}
        </div>
      )}
    </div>
  )
}
