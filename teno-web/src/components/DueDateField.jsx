import { getUiConfig } from '../utils/uiConfig'
import { NO_DUE, quickDue, withColon, withDashes } from '../lib/dueDate'
import NotificationControl from './NotificationControl'

const QUICK_PICKS = ['today', 'tomorrow', 'nextWeek']

/** Due date of a reminder: quick picks and two text fields. Shared with the extension. */
export default function DueDateField({ value, onChange, invalid = false, styleMode = 'minimal' }) {
  const ui = getUiConfig(styleMode)

  return (
    <div className="due-field" role="group" aria-label="Due date and time">
      <div className="due-row">
        {QUICK_PICKS.map((pick) => (
          <button key={pick} type="button" onClick={() => onChange(quickDue(pick))}>{ui.due[pick]}</button>
        ))}
        {(value.date || value.time) && (
          <button type="button" onClick={() => onChange(NO_DUE)}>{ui.due.remove}</button>
        )}
      </div>
      <div className="due-row">
        <input
          type="text"
          inputMode="numeric"
          autoComplete="off"
          aria-label="Due date"
          aria-invalid={invalid}
          placeholder="YYYY-MM-DD"
          maxLength={10}
          value={value.date}
          onChange={(event) => onChange({ ...value, date: withDashes(event.target.value) })}
        />
        <input
          type="text"
          inputMode="numeric"
          autoComplete="off"
          aria-label="Due time"
          aria-invalid={invalid}
          placeholder="HH:MM (09:00)"
          maxLength={8}
          value={value.time}
          onChange={(event) => onChange({ ...value, time: withColon(event.target.value) })}
        />
      </div>
      {invalid && <p role="alert">{ui.due.invalid}</p>}
      <div className="notification-note">{ui.due.note}</div>
      <NotificationControl styleMode={styleMode} />
    </div>
  )
}
