import { getUiConfig } from '../utils/uiConfig'

/**
 * Messages that stay on screen until dismissed. The extension uses it too, so the
 * style comes in as a prop instead of from the theme context.
 *
 * alerts: [{ id, text, onDismiss }]
 */
export default function AlertBanner({ alerts, styleMode = 'minimal' }) {
  const ui = getUiConfig(styleMode)
  if (alerts.length === 0) return null

  return (
    <div className="app-alerts">
      {alerts.map((alert) => (
        <div key={alert.id} className="app-alert" role="alert">
          <span>{alert.text}</span>
          <button type="button" className="app-alert-dismiss" onClick={alert.onDismiss}>{ui.alerts.dismiss}</button>
        </div>
      ))}
    </div>
  )
}
