import { useEffect, useRef } from 'react'
import { Search } from 'lucide-react'
import { getUiConfig } from '../utils/uiConfig'

const isTyping = (target) => ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable === true
const hasTouchScreen = () => Boolean(window.matchMedia?.('(pointer: coarse)').matches)
const isDialogOpen = () => Boolean(document.querySelector('.custom-modal-overlay, [role="dialog"]'))

/**
 * Search box of a list, shared with the extension. "/" focuses it, Esc clears it,
 * and Enter leaves it so the number keys open the results. A touch screen gets no hint about "/".
 */
export default function ListSearch({ value, onChange, isActive = true, styleMode = 'minimal', name }) {
  const ui = getUiConfig(styleMode)
  const inputRef = useRef(null)

  useEffect(() => {
    if (!isActive) return undefined

    const handleKeyDown = (event) => {
      if (event.ctrlKey || event.metaKey || event.altKey || isDialogOpen()) return
      if (event.target !== inputRef.current && isTyping(event.target)) return

      if (event.key === 'Escape') {
        onChange('')
        inputRef.current.blur()
      } else if (event.key === '/' && event.target !== inputRef.current) {
        event.preventDefault()
        inputRef.current.focus()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isActive, onChange])

  return (
    <div className="list-search">
      {styleMode === 'modern' && <Search size={14} className="list-search-icon" aria-hidden="true" />}
      <input
        ref={inputRef}
        type="text"
        className="list-search-input"
        aria-label={`Search ${name}`}
        placeholder={hasTouchScreen() ? ui.placeholders.search : ui.list.search}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => { if (event.key === 'Enter') event.currentTarget.blur() }}
      />
      {value && (
        <button type="button" className="list-search-clear" onClick={() => { onChange(''); inputRef.current.focus() }}>
          {ui.list.clear}
        </button>
      )}
    </div>
  )
}
