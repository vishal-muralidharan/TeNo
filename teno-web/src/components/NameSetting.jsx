import { useState } from 'react'
import { cleanName, updateDisplayName } from '../api/user'
import { getUiConfig } from '../utils/uiConfig'

/** The user's name in Settings, with a form to change it. */
export default function NameSetting({ user, styleMode }) {
  const ui = getUiConfig(styleMode).name
  const [draft, setDraft] = useState(null) // null when not editing
  const [error, setError] = useState('')
  const [isSaving, setIsSaving] = useState(false)
  const [isSaved, setIsSaved] = useState(false)

  const open = () => {
    setDraft(user?.displayName || '')
    setError('')
    setIsSaved(false)
  }

  const save = async (event) => {
    event.preventDefault()
    if (!cleanName(draft)) {
      setError(ui.invalid)
      return
    }
    setError('')
    setIsSaving(true)
    try {
      await updateDisplayName(draft)
      setDraft(null)
      setIsSaved(true)
    } catch (failure) {
      console.error('Failed to change the name:', failure)
      setError(ui.failed)
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <>
      <div className="settings-kv">
        <span>full name</span>
        <strong className="settings-name">{user?.displayName || 'unknown'}</strong>
      </div>
      {draft === null ? (
        <button type="button" className="settings-password-trigger" onClick={open}>{ui.edit}</button>
      ) : (
        <form className="name-form" onSubmit={save}>
          <input
            type="text"
            aria-label="Full name"
            aria-invalid={Boolean(error)}
            autoComplete="name"
            autoFocus
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
          />
          {error && <p className="name-error" role="alert">{error}</p>}
          <button type="button" disabled={isSaving} onClick={() => setDraft(null)}>{ui.cancel}</button>
          <button type="submit" className="btn-primary" disabled={isSaving}>{isSaving ? ui.saving : ui.save}</button>
        </form>
      )}
      <p className="name-status" role="status">{isSaved ? ui.saved : ''}</p>
    </>
  )
}
