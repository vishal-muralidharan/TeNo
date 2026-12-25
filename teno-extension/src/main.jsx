import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import './index.css'
import { isPopup } from './browserTab'
import ErrorBoundary from "../../teno-web/src/components/ErrorBoundary.jsx"

// Chrome sizes a popup by its content, so the popup needs a size of its own
if (isPopup()) document.documentElement.classList.add('in-popup')

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </React.StrictMode>,
)