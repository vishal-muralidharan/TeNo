import { useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { getUiConfig } from '../utils/uiConfig'
import { useDialog } from '../lib/useDialog'
import { copyText } from '../lib/copyText'
import { fillVariables } from '../lib/promptVariables'

/**
 * Asks for the value of each {{variable}} before a prompt is copied. Shared with the extension.
 * Only the copied text changes, never the saved prompt.
 */
export default function PromptVariablesModal({ title, content, names, onCopied, onClose, styleMode = 'minimal' }) {
  const ui = getUiConfig(styleMode).variables
  const [values, setValues] = useState({})
  const [failed, setFailed] = useState(false)
  const firstField = useRef(null)
  const fieldId = useId()
  useDialog(firstField, { onClose })

  // Own values only: a variable can be called "constructor"
  const valueOf = (name) => (Object.hasOwn(values, name) ? values[name] : '')
  const blank = names.filter((name) => !valueOf(name).trim())

  const copy = async (text) => {
    setFailed(false)
    try {
      await copyText(text)
      onCopied()
    } catch (error) {
      console.error('Failed to copy prompt:', error)
      setFailed(true)
    }
  }

  const handleSubmit = (event) => {
    event.preventDefault()
    copy(fillVariables(content, values))
  }

  return createPortal(
    <div className="custom-modal-overlay" onClick={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <form
        className="custom-modal variables-modal"
        role="dialog"
        aria-modal="true"
        aria-label={ui.title}
        onSubmit={handleSubmit}
        onKeyDown={(event) => { if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) handleSubmit(event) }}
      >
        <h3>{title || ui.title}</h3>
        {names.map((name, index) => (
          <div key={name} className="variables-field">
            <label htmlFor={`${fieldId}-${index}`}>{name}</label>
            <textarea
              id={`${fieldId}-${index}`}
              ref={index === 0 ? firstField : undefined}
              rows={2}
              value={valueOf(name)}
              onChange={(event) => setValues({ ...values, [name]: event.target.value })}
            />
          </div>
        ))}
        <div className="variables-note" role="status">
          {blank.length > 0 && ui.blank.replace('{names}', () => blank.map((name) => `{{${name}}}`).join(', '))}
        </div>
        {failed && <div className="variables-error" role="alert">{ui.copyFailed}</div>}
        <div className="modal-actions">
          <button type="button" onClick={onClose}>{ui.cancel}</button>
          <button type="button" onClick={() => copy(content)}>{ui.asIs}</button>
          <button type="submit" className="btn-primary">{ui.copy}</button>
        </div>
      </form>
    </div>,
    document.body
  )
}
