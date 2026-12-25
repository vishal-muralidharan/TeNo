import { useState } from 'react'
import { createPortal } from 'react-dom'
import { getUiConfig } from '../utils/uiConfig'
import { formatClock } from '../lib/appHelpers'
import { toMs } from '../lib/linkOrder'

/**
 * The collapsed list of completed reminders. Shared with the extension.
 * `onDelete` gets the ids to delete for good, after the user confirms.
 * A reminder with `readOnly` is in a label the user can only view. One with `isOthers` belongs to
 * another member of a shared label: deleting all leaves it, because it cannot be undone.
 * The cart shows its bought items with it, through `words`.
 */
export default function CompletedReminders({ reminders, onRestore, onDelete, now, styleMode = 'minimal', words }) {
  const ui = words || getUiConfig(styleMode).completed
  const [isOpen, setIsOpen] = useState(false)
  const [pending, setPending] = useState(null) // reminders waiting for confirmation

  const own = reminders.filter((reminder) => !reminder.readOnly && !reminder.isOthers)

  const confirmDelete = () => {
    onDelete(pending.map((reminder) => reminder.id))
    setPending(null)
  }

  return (
    <section className="section-block completed-section">
      <button type="button" className="completed-toggle" aria-expanded={isOpen} onClick={() => setIsOpen(!isOpen)}>
        {(isOpen ? ui.hide : ui.show).replace('{n}', reminders.length)}
      </button>

      {isOpen && reminders.length === 0 && <p className="section-empty">{ui.empty}</p>}
      {isOpen && reminders.length > 0 && (
        <>
          <ul className="completed-list">
            {reminders.map((reminder) => (
              <li key={reminder.id} className="completed-item">
                <div className="item-text-stack">
                  <span className="completed-text">{reminder.text}</span>
                  <span className="due-text">
                    {ui.when.replace('{when}', formatClock(toMs(reminder.completedAt), now))}
                    {reminder.label && ` · ${reminder.label}`}
                  </span>
                </div>
                {!reminder.readOnly && (
                  <div className="completed-actions">
                    <button type="button" onClick={() => onRestore(reminder.id)}>{ui.restore}</button>
                    <button type="button" onClick={() => setPending([reminder])}>{ui.remove}</button>
                  </div>
                )}
              </li>
            ))}
          </ul>
          {own.length > 0 && <button type="button" className="completed-toggle" onClick={() => setPending(own)}>{ui.clear}</button>}
        </>
      )}

      {pending && createPortal(
        <div className="custom-modal-overlay" onClick={(event) => { if (event.target === event.currentTarget) setPending(null) }}>
          <div className="custom-modal" role="dialog" aria-modal="true" aria-label={ui.confirm}>
            <p>{pending.length === 1 ? ui.confirmOne : ui.confirmAll.replace('{n}', pending.length)}</p>
            <div className="modal-actions">
              <button type="button" onClick={() => setPending(null)}>{ui.cancel}</button>
              <button type="button" className="danger" onClick={confirmDelete}>{ui.confirm}</button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </section>
  )
}
