import { useRef, useState } from 'react'
import { getUiConfig } from '../utils/uiConfig'
import { ImportError, KINDS, MAX_IMPORT_BYTES, planImport, readImport } from '../lib/importData'

/** Settings card: import a browser bookmarks file or a TeNo export, after a preview. */
export default function ImportSection({ dbApi, styleMode }) {
  const ui = getUiConfig(styleMode).import
  const fileInput = useRef(null)
  const [file, setFile] = useState(null) // { items, shortened }, as read
  const [plan, setPlan] = useState(null)
  const [busy, setBusy] = useState('') // '' | 'reading' | 'saving'
  const [message, setMessage] = useState(null) // { role, text }

  const showError = (error) => {
    if (!(error instanceof ImportError)) console.error('Import failed:', error)
    setMessage({ role: 'alert', text: ui.errors[error instanceof ImportError ? error.code : 'offline'] })
  }

  // Compared with the server each time, so a second try skips what the first one saved
  const preview = async (contents) => {
    setPlan(planImport(contents.items, await dbApi.loadForImport()))
  }

  const run = async (kind, work) => {
    setBusy(kind)
    setMessage(null)
    try {
      await work()
    } catch (error) {
      showError(error)
    } finally {
      setBusy('')
    }
  }

  const handleFile = (event) => {
    const [chosen] = event.target.files
    event.target.value = '' // the same file can be chosen again
    if (!chosen) return
    setFile(null)
    setPlan(null)
    run('reading', async () => {
      if (chosen.size > MAX_IMPORT_BYTES) throw new ImportError('tooBig')
      const contents = readImport(await chosen.text())
      setFile(contents)
      await preview(contents)
    })
  }

  const close = () => {
    setFile(null)
    setPlan(null)
  }

  const handleImport = () => run('saving', async () => {
    let saved = 0
    try {
      await dbApi.importItems(plan.fresh, (count) => { saved += count })
      close()
      setMessage({ role: 'status', text: ui.done.replace('{n}', saved) })
    } catch (error) {
      console.error('Import stopped:', error)
      setPlan(null)
      setMessage({ role: 'alert', text: ui.partial.replace('{n}', saved).replace('{total}', plan.total) })
    }
  })

  return (
    <article className="settings-card import-section">
      <h3>{ui.title}</h3>
      <div className="import-note">{ui.hint}</div>

      <input ref={fileInput} type="file" accept=".html,.htm,.json" aria-label={ui.choose} hidden onChange={handleFile} />
      {!plan && (
        <div className="import-actions">
          <button type="button" disabled={Boolean(busy)} onClick={() => fileInput.current.click()}>{busy === 'reading' ? ui.reading : ui.choose}</button>
          {file && !busy && <button type="button" onClick={() => run('reading', () => preview(file))}>{ui.retry}</button>}
        </div>
      )}

      {plan && (
        <div role="group" aria-label={ui.preview}>
          {KINDS.filter((kind) => file.items[kind].length > 0).map((kind) => (
            <div key={kind} className="settings-kv">
              <span>{ui.kinds[kind]}</span>
              <strong>
                {ui.counts
                  .replace('{new}', plan.counts[kind].fresh)
                  .replace('{duplicate}', plan.counts[kind].duplicate)
                  .replace('{skipped}', plan.counts[kind].skipped)}
              </strong>
            </div>
          ))}
          {file.shortened > 0 && <div className="import-note">{ui.shortened.replace('{n}', file.shortened)}</div>}
          {plan.total === 0 && <div className="import-note">{ui.nothingNew}</div>}
          <div className="import-actions">
            <button type="button" disabled={Boolean(busy)} onClick={close}>{ui.cancel}</button>
            {plan.total > 0 && (
              <button type="button" className="btn-primary" disabled={Boolean(busy)} onClick={handleImport}>
                {busy === 'saving' ? ui.saving : ui.save.replace('{n}', plan.total)}
              </button>
            )}
          </div>
        </div>
      )}

      {message && <div className={message.role === 'alert' ? 'import-error' : 'import-done'} role={message.role}>{message.text}</div>}
    </article>
  )
}
