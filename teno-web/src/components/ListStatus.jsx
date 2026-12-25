import { CircleAlert, CircleCheck, Inbox, SearchX } from 'lucide-react'
import { getUiConfig } from '../utils/uiConfig'

const ICONS = { empty: Inbox, allDone: CircleCheck, noMatches: SearchX, error: CircleAlert }

/**
 * Says why a list shows nothing. kind: 'loading', 'error', 'empty', 'allDone' or 'noMatches'.
 * `onAction` is the way out of an empty list. Shared with the extension.
 */
export default function ListStatus({ kind, onAction, styleMode = 'minimal' }) {
  const ui = getUiConfig(styleMode)
  const Icon = styleMode === 'modern' ? ICONS[kind] : null

  return (
    <div className="list-status" role={kind === 'error' ? 'alert' : 'status'}>
      {Icon && <Icon size={20} aria-hidden="true" />}
      <p>{ui.list[kind]}</p>
      {kind === 'loading' && [1, 2, 3].map((n) => <div key={n} className="list-skeleton" aria-hidden="true" />)}
      {kind === 'empty' && onAction && (
        <button type="button" onClick={(event) => { event.stopPropagation(); onAction() }}>{ui.list.addFirst}</button>
      )}
    </div>
  )
}
