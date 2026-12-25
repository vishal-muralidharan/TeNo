import { useState } from 'react'
import { getUiConfig } from '../utils/uiConfig'
import { notificationStatus, requestNotifications } from '../lib/notify'

/** Offers browser notifications. Permission is asked only when the button is clicked. */
export default function NotificationControl({ styleMode = 'minimal' }) {
  const ui = getUiConfig(styleMode)
  const [status, setStatus] = useState(notificationStatus)

  if (status === 'default') {
    return (
      <button
        type="button"
        className="notification-control"
        onClick={async () => setStatus(await requestNotifications())}
      >
        {ui.alerts.allow}
      </button>
    )
  }

  const note = { granted: ui.alerts.allowed, denied: ui.alerts.blocked }[status] || ui.alerts.unsupported
  return <div className="notification-note">{note}</div>
}
