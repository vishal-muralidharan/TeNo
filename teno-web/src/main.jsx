import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import './index.css'
import { ThemeProvider } from './ThemeContext.jsx'
import { FeatureFlagProvider } from './FeatureFlagContext.jsx'
import { HelmetProvider } from 'react-helmet-async'
import ErrorBoundary from './components/ErrorBoundary.jsx'

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <HelmetProvider>
      <ThemeProvider>
        <FeatureFlagProvider>
          <ErrorBoundary>
            <App />
          </ErrorBoundary>
        </FeatureFlagProvider>
      </ThemeProvider>
    </HelmetProvider>
  </React.StrictMode>,
)