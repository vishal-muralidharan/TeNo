import React, { lazy, Suspense } from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import './index.css'
import { ThemeProvider } from './ThemeContext.jsx'
import { FeatureFlagProvider } from './FeatureFlagContext.jsx'
import { HelmetProvider } from 'react-helmet-async'
import ErrorBoundary from './components/ErrorBoundary.jsx'
import { isAdminPath } from './admin/isAdminPath.js'

// The admin area is a separate app with its own sign in. Visitors of TeNo never download it.
const Admin = lazy(() => import('./admin/index.jsx'))

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <HelmetProvider>
      <ThemeProvider>
        {isAdminPath(window.location.pathname) ? (
          <ErrorBoundary>
            <Suspense fallback={null}>
              <Admin />
            </Suspense>
          </ErrorBoundary>
        ) : (
          <FeatureFlagProvider>
            <ErrorBoundary>
              <App />
            </ErrorBoundary>
          </FeatureFlagProvider>
        )}
      </ThemeProvider>
    </HelmetProvider>
  </React.StrictMode>,
)