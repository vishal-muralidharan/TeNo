import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { auth, db } from './firebase';
import { STYLE_CHANGE_MS } from './lib/timing';
import { resolveTheme } from './lib/resolveTheme';

const ThemeContext = createContext();

export const useTheme = () => useContext(ThemeContext);

// ── Synchronous bootstrap ────────────────────────────────────────────────────
// Read localStorage immediately (before any React render) so the correct
// data-theme / data-style attributes are stamped on <html> from frame 0.
// This prevents ANY flash of the wrong loader or wrong theme.
let _bootstrapTheme = 'dark';
let _bootstrapStyle = 'minimal';

try {
  const sessionData = localStorage.getItem('teno_session');
  if (sessionData) {
    const session = JSON.parse(sessionData);
    if (session.preferences) {
      _bootstrapTheme = session.preferences.theme || 'dark';
      _bootstrapStyle = session.preferences.styleMode || 'minimal';
    }
  } else {
    _bootstrapTheme = localStorage.getItem('theme') || 'dark';
    _bootstrapStyle = localStorage.getItem('styleMode') || 'minimal';
  }
} catch (e) {
  _bootstrapTheme = localStorage.getItem('theme') || 'dark';
  _bootstrapStyle = localStorage.getItem('styleMode') || 'minimal';
}

document.documentElement.setAttribute('data-theme', resolveTheme(_bootstrapTheme));
document.documentElement.setAttribute('data-style', _bootstrapStyle);
// ────────────────────────────────────────────────────────────────────────────

export const ThemeProvider = ({ children }) => {
  // Lazy initialisers — read localStorage once synchronously so the first
  // render already has the correct values (no extra re-render / flash).
  const [theme, setThemeState] = useState(() => _bootstrapTheme);
  const [styleMode, setStyleModeState] = useState(() => _bootstrapStyle);
  const [currentUser, setCurrentUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isThemeReady, setIsThemeReady] = useState(false);
  const [styleModeChanging, setStyleModeChanging] = useState(false);
  const styleModeChangeTimerRef = useRef(null);

  // Apply theme attributes to document
  const applyTheme = (newTheme, newStyleMode) => {
    document.documentElement.setAttribute('data-theme', resolveTheme(newTheme));
    document.documentElement.setAttribute('data-style', newStyleMode);
  };

  useEffect(() => {
    if (theme !== 'system') return undefined;
    const media = window.matchMedia?.('(prefers-color-scheme: dark)');
    const follow = () => applyTheme(theme, styleMode);
    media?.addEventListener?.('change', follow);
    return () => media?.removeEventListener?.('change', follow);
  }, [theme, styleMode]);

  // Sync state to local storage and document
  const setTheme = async (newTheme) => {
    setThemeState(newTheme);
    localStorage.setItem('theme', newTheme);
    try {
      const session = JSON.parse(localStorage.getItem('teno_session') || '{}');
      session.preferences = { ...session.preferences, theme: newTheme, styleMode };
      localStorage.setItem('teno_session', JSON.stringify(session));
    } catch(e) {}
    applyTheme(newTheme, styleMode);

    if (currentUser) {
      try {
        await setDoc(doc(db, 'users', currentUser.uid), {
          preferences: { theme: newTheme, styleMode }
        }, { merge: true });
      } catch (error) {
        console.error("Error saving theme to Firestore:", error);
      }
    }
  };

  const setStyleMode = async (newStyleMode) => {
    // Show loading screen for style mode transitions
    if (styleModeChangeTimerRef.current) clearTimeout(styleModeChangeTimerRef.current);
    setStyleModeChanging(true);

    setStyleModeState(newStyleMode);
    localStorage.setItem('styleMode', newStyleMode);
    try {
      const session = JSON.parse(localStorage.getItem('teno_session') || '{}');
      session.preferences = { ...session.preferences, theme, styleMode: newStyleMode };
      localStorage.setItem('teno_session', JSON.stringify(session));
    } catch(e) {}
    applyTheme(theme, newStyleMode);

    if (currentUser) {
      try {
        await setDoc(doc(db, 'users', currentUser.uid), {
          preferences: { theme, styleMode: newStyleMode }
        }, { merge: true });
      } catch (error) {
        console.error("Error saving styleMode to Firestore:", error);
      }
    }

    // Keep loading screen up long enough for new styles to settle
    styleModeChangeTimerRef.current = setTimeout(() => {
      setStyleModeChanging(false);
    }, STYLE_CHANGE_MS);
  };

  useEffect(() => {
    const initTheme = async (user) => {
      let initialTheme = null;
      let initialStyleMode = null;

      // 1. Try Firestore if authenticated
      if (user) {
        try {
          const docRef = doc(db, 'users', user.uid);
          const docSnap = await getDoc(docRef);
          if (docSnap.exists() && docSnap.data().preferences) {
            initialTheme = docSnap.data().preferences.theme;
            initialStyleMode = docSnap.data().preferences.styleMode;
          }
        } catch (error) {
          console.error("Error fetching preferences from Firestore:", error);
        }
      }

      // 2. Fallback to LocalStorage (teno_session or old keys)
      if (!initialTheme || !initialStyleMode) {
        try {
          const session = JSON.parse(localStorage.getItem('teno_session'));
          if (session && session.preferences) {
            if (!initialTheme) initialTheme = session.preferences.theme;
            if (!initialStyleMode) initialStyleMode = session.preferences.styleMode;
          }
        } catch(e) {}
      }
      if (!initialTheme) initialTheme = localStorage.getItem('theme');
      if (!initialStyleMode) initialStyleMode = localStorage.getItem('styleMode');

      // 3. Fallback to System Preferences or Defaults
      if (!initialTheme) {
        initialTheme = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
      }
      if (!initialStyleMode) {
        initialStyleMode = 'minimal';
      }

      setThemeState(initialTheme);
      setStyleModeState(initialStyleMode);
      applyTheme(initialTheme, initialStyleMode);
      setLoading(false);
      
      // Ensure the DOM has time to paint the new attributes before fading out
      requestAnimationFrame(() => {
        setIsThemeReady(true);
      });
    };

    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setCurrentUser(user);
      initTheme(user);
    });

    return () => unsubscribe();
  }, []);

  return (
    <ThemeContext.Provider value={{ theme, styleMode, setTheme, setStyleMode, loading, isThemeReady, styleModeChanging }}>
      {children}
    </ThemeContext.Provider>
  );
};
