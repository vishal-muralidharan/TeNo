import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { doc, onSnapshot } from 'firebase/firestore'
import { db } from './firebase'
import { DEFAULT_FEATURE_FLAGS, isEnabled as _isEnabled, resolveFlags } from './utils/featureFlags'

// ── Context ──────────────────────────────────────────────────────────────────
const FeatureFlagContext = createContext({
  flags: DEFAULT_FEATURE_FLAGS,
  isEnabled: (/** @type {string} */ key) => _isEnabled(DEFAULT_FEATURE_FLAGS, key),
})

/**
 * useFeatureFlags(): access feature flags from any component.
 *
 * Returns:
 *   flags      the full { links: true, cart: false, … } object
 *   isEnabled  convenience function: isEnabled('cart') → boolean
 *
 * Flags are changed on the admin page only (src/admin).
 */
export const useFeatureFlags = () => useContext(FeatureFlagContext)

// ── Provider ─────────────────────────────────────────────────────────────────
/**
 * <FeatureFlagProvider> wraps the app. It starts with the defaults, so there is no loading state, and then follows
 * `system_config/feature_flags`. The document is global and public, so this does not depend on who is signed in.
 */
export const FeatureFlagProvider = ({ children }) => {
  const [flags, setFlags] = useState(DEFAULT_FEATURE_FLAGS)

  useEffect(() => {
    return onSnapshot(
      doc(db, 'system_config', 'feature_flags'),
      (snapshot) => setFlags(resolveFlags(snapshot.exists() ? snapshot.data() : null)),
      (error) => {
        // Permission error or network failure: keep what we have, log for debug
        console.error('[FeatureFlags] Firestore listener error:', error)
      },
    )
  }, [])

  // Stable callback so consumers don't re-render when flags haven't changed
  const isEnabled = useCallback((key) => _isEnabled(flags, key), [flags])
  const value = useMemo(() => ({ flags, isEnabled }), [flags, isEnabled])

  return <FeatureFlagContext.Provider value={value}>{children}</FeatureFlagContext.Provider>
}
