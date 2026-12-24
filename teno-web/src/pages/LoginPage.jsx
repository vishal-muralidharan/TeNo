import React, { useState } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import {
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  updateProfile,
  signInWithEmailAndPassword,
} from 'firebase/auth'
import { auth, db } from '../firebase'
import { doc, setDoc, serverTimestamp } from 'firebase/firestore'
import { useTheme } from '../ThemeContext'
import { getUiConfig } from '../utils/uiConfig'
import { termsConsentFields } from '../lib/legal'

function getAuthErrorMessage(error) {
  if (!error) return 'Authentication failed.'
  const code = error.code || ''

  if (code === 'auth/internal-error') {
    return 'Firebase internal auth error. Check your Firebase Auth configuration and try again.'
  }

  if (code === 'auth/operation-not-allowed') return 'This sign-in method is disabled in Firebase Auth settings.'
  if (code === 'auth/invalid-credential') return 'Invalid login credentials.'
  if (code === 'auth/invalid-email') return 'Invalid email format.'
  if (code === 'auth/user-not-found') return 'No account found for this email.'
  if (code === 'auth/wrong-password') return 'Incorrect password.'

  return error.message || 'Authentication failed.'
}

function isStrongPassword(pass) {
  const minLength = 8
  const hasUpper = /[A-Z]/.test(pass)
  const hasLower = /[a-z]/.test(pass)
  const hasNumber = /[0-9]/.test(pass)
  const hasSpecial = /[!@#$%^&*(),.?":{}|<>]/.test(pass)
  return pass.length >= minLength && hasUpper && hasLower && hasNumber && hasSpecial
}

export default function LoginPage({ user, loadingAuth }) {
  const location = useLocation()
  const { styleMode } = useTheme()
  const ui = getUiConfig(styleMode)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [agreedToTerms, setAgreedToTerms] = useState(false)
  const [isRegistering, setIsRegistering] = useState(false)
  const [isResettingPassword, setIsResettingPassword] = useState(false)
  const [authError, setAuthError] = useState('')
  const [authStatus, setAuthStatus] = useState('')
  const showBackToLogin = isRegistering || isResettingPassword

  if (loadingAuth) {
    return <div style={{ padding: '2rem', textAlign: 'center', color: '#666' }}>Loading...</div>
  }

  if (user) {
    const returnTo = location.state?.returnTo || '/app'
    return <Navigate to={returnTo} replace />
  }

  const handlePasswordReset = async (e) => {
    e.preventDefault()

    if (!email) {
      setAuthError('Please enter your email to reset your password.')
      return
    }

    try {
      setAuthError('')
      setAuthStatus('Sending password reset email...')
      await sendPasswordResetEmail(auth, email)
      setAuthStatus('check your spam folder for the password reset link.')
    } catch (error) {
      console.error(error)
      setAuthError(getAuthErrorMessage(error))
      setAuthStatus('')
    }
  }

  const handleEmailAuth = async (e) => {
    e.preventDefault()

    try {
      setAuthError('')
      setAuthStatus('')

      if (isRegistering) {
        if (!agreedToTerms) {
          setAuthError('Please accept the terms to continue.')
          return
        }

        if (!name.trim()) {
          setAuthError('Please enter your name.')
          return
        }

        if (password !== confirmPassword) {
          setAuthError('Passwords do not match.')
          return
        }

        if (!isStrongPassword(password)) {
          setAuthError('Password must be at least 8 characters long and include an uppercase letter, a lowercase letter, a number, and a special character.')
          return
        }

        const userCredential = await createUserWithEmailAndPassword(auth, email, password)
        await updateProfile(userCredential.user, { displayName: name })
        
        // Ensure user is stored in the database with their UID as the primary key
        await setDoc(doc(db, 'users', userCredential.user.uid), {
          uid: userCredential.user.uid,
          name: name,
          email: email,
          createdAt: serverTimestamp(),
          ...termsConsentFields(),
          preferences: { theme: 'system', styleMode: 'modern' }
        })

        await auth.currentUser.reload()
        setAuthStatus('Registration successful.')
      } else {
        await signInWithEmailAndPassword(auth, email, password)
      }
    } catch (error) {
      console.error(error)
      setAuthError(getAuthErrorMessage(error))
    }
  }

  return (
    <div className="auth-page">
      <header className="app-header">
        <div className="brand">
          <h1 className="brand-logo-text">{ui.logo}</h1>
          <div className="topbar-actions">
            {showBackToLogin && (
              <button
                type="button"
                className="topbar-action-btn"
                onClick={() => {
                  setIsRegistering(false)
                  setIsResettingPassword(false)
                  setAuthError('')
                  setAuthStatus('')
                }}
              >
                back
              </button>
            )}
          </div>
        </div>
      </header>

      <div className="auth-main">
      <div className="auth-container" style={{ padding: '2rem', width: '500px', height: '500px', background: 'var(--bg-surface)', border: '1px var(--border-style) var(--border-color)', borderRadius: 'var(--border-radius)', boxShadow: 'var(--shadow-card)', position: 'relative' }}>
        <div style={{ position: 'absolute', top: '2rem', left: '2rem', right: '2rem', height: '80px', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <h2 style={{ fontSize: '1.7rem', marginBottom: '0.4rem', textAlign: 'center', margin: '0', color: 'var(--text-primary)' }}>Welcome to TeNo</h2>
        </div>

        {isResettingPassword ? (
          <form onSubmit={handlePasswordReset} style={{ position: 'absolute', top: '100px', bottom: '2rem', left: '2rem', right: '2rem', display: 'flex', flexDirection: 'column' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.8rem', justifyContent: 'center', flex: 1, paddingBottom: '90px' }}>
              {authError && (
                <div style={{ background: 'var(--bg-elevated)', border: '1px solid var(--color-danger)', color: 'var(--color-danger)', padding: '0.5rem', borderRadius: '6px', fontSize: '0.85rem', textAlign: 'center', marginBottom: '0.5rem' }}>
                  {authError}
                </div>
              )}
              {authStatus && !authError && (
                <div style={{ background: 'var(--bg-elevated)', border: '1px solid var(--color-success)', color: 'var(--color-success)', padding: '0.5rem', borderRadius: '6px', fontSize: '0.85rem', textAlign: 'center', marginBottom: '0.5rem' }}>
                  {authStatus}
                </div>
              )}
              <div className="typing-caret-field" data-empty={!email}>
                <input
                  type="email"
                  aria-label="enter your email"
                  autoComplete="email"
                  placeholder="Enter your email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  style={{ padding: '0.75rem', borderRadius: 'var(--border-radius)', background: 'var(--bg-app)', color: 'var(--text-primary)', border: '1px var(--border-style) var(--border-color)', fontFamily: 'inherit', fontSize: '1rem' }}
                />
              </div>
            </div>
            <div style={{ position: 'absolute', bottom: '0', left: '0', right: '0', height: '80px', display: 'flex', flexDirection: 'column', justifyContent: 'flex-end' }}>
              <button type="submit" className="btn-primary" style={{ width: '100%', padding: '0.75rem', fontSize: '1rem', fontFamily: 'inherit', fontWeight: '500' }}>
                Send Reset Email
              </button>
              <p
                onClick={() => { setIsResettingPassword(false); setAuthError(''); setAuthStatus('') }}
                style={{ textAlign: 'center', fontSize: '0.95rem', color: 'var(--text-muted)', cursor: 'pointer', marginTop: '1rem', textDecoration: 'underline', marginBottom: '0' }}
              >
                Back to log in
              </p>
            </div>
          </form>
        ) : (
          <form onSubmit={handleEmailAuth} style={{ position: 'absolute', top: '100px', bottom: '2rem', left: '2rem', right: '2rem', display: 'flex', flexDirection: 'column' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.8rem', justifyContent: 'center', flex: 1, paddingBottom: '90px' }}>
              {authError && (
                <div style={{ background: 'var(--bg-elevated)', border: '1px solid var(--color-danger)', color: 'var(--color-danger)', padding: '0.5rem', borderRadius: '6px', fontSize: '0.85rem', textAlign: 'center', marginBottom: '0.5rem' }}>
                  {authError}
                </div>
              )}
              {authStatus && !authError && (
                <div style={{ background: 'var(--bg-elevated)', border: '1px solid var(--color-success)', color: 'var(--color-success)', padding: '0.5rem', borderRadius: '6px', fontSize: '0.85rem', textAlign: 'center', marginBottom: '0.5rem' }}>
                  {authStatus}
                </div>
              )}
              {isRegistering && (
                <div className="typing-caret-field" data-empty={!name}>
                  <input
                    type="text"
                    aria-label="full name"
                    autoComplete="name"
                    placeholder="Full Name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required={isRegistering}
                    style={{ padding: '0.75rem', borderRadius: 'var(--border-radius)', background: 'var(--bg-app)', color: 'var(--text-primary)', border: '1px var(--border-style) var(--border-color)', fontFamily: 'inherit', fontSize: '1rem' }}
                  />
                </div>
              )}
              <div className="typing-caret-field" data-empty={!email}>
                <input
                  type="email"
                  aria-label="email"
                  autoComplete="email"
                  placeholder="Email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  style={{ padding: '0.75rem', borderRadius: 'var(--border-radius)', background: 'var(--bg-app)', color: 'var(--text-primary)', border: '1px var(--border-style) var(--border-color)', fontFamily: 'inherit', fontSize: '1rem' }}
                />
              </div>
              <div className="typing-caret-field" data-empty={!password}>
                <input
                  type="password"
                  aria-label="password"
                  autoComplete={isRegistering ? 'new-password' : 'current-password'}
                  placeholder="Password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  style={{ padding: '0.75rem', borderRadius: 'var(--border-radius)', background: 'var(--bg-app)', color: 'var(--text-primary)', border: '1px var(--border-style) var(--border-color)', fontFamily: 'inherit', fontSize: '1rem' }}
                />
              </div>
              {isRegistering && (
                <div className="typing-caret-field" data-empty={!confirmPassword}>
                  <input
                    type="password"
                    aria-label="confirm password"
                    autoComplete="new-password"
                    placeholder="Confirm Password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required={isRegistering}
                    style={{ padding: '0.75rem', borderRadius: 'var(--border-radius)', background: 'var(--bg-app)', color: 'var(--text-primary)', border: '1px var(--border-style) var(--border-color)', fontFamily: 'inherit', fontSize: '1rem' }}
                  />
                </div>
              )}
              {isRegistering && (
                <label style={{ display: 'flex', alignItems: 'flex-start', gap: '0.5rem', fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                  <input
                    type="checkbox"
                    checked={agreedToTerms}
                    onChange={(e) => setAgreedToTerms(e.target.checked)}
                    style={{ marginTop: '0.2rem' }}
                  />
                  <span>
                    I agree to the <a href="/terms" rel="noopener noreferrer">Terms of Service</a>, the <a href="/terms-and-conditions" rel="noopener noreferrer">Terms and Conditions</a> and the <a href="/privacy" rel="noopener noreferrer">Privacy Policy</a>.
                  </span>
                </label>
              )}
              {!isRegistering && (
                <p
                  onClick={() => { setIsResettingPassword(true); setAuthError(''); setAuthStatus('') }}
                  style={{ textAlign: 'right', fontSize: '0.85rem', color: 'var(--text-muted)', cursor: 'pointer', marginTop: '0', textDecoration: 'underline' }}
                >
                  Forgot password?
                </p>
              )}
            </div>

            <div style={{ position: 'absolute', bottom: '0', left: '0', right: '0', height: '80px', display: 'flex', flexDirection: 'column', justifyContent: 'flex-end' }}>
              <button type="submit" className="btn-primary" style={{ width: '100%', padding: '0.75rem', fontSize: '1rem', fontFamily: 'inherit', fontWeight: '500' }}>
                {isRegistering ? 'Create Account' : 'Log in'}
              </button>
              <p
                onClick={() => {
                  setIsRegistering(!isRegistering)
                  setAuthError('')
                  setAuthStatus('')
                  setPassword('')
                  setConfirmPassword('')
                }}
                style={{ textAlign: 'center', fontSize: '0.95rem', color: 'var(--text-muted)', cursor: 'pointer', marginTop: '1rem', textDecoration: 'underline', marginBottom: '0' }}
              >
                {isRegistering ? 'Already have an account? Log in' : 'Need an account? Register'}
              </p>
            </div>
          </form>
        )}
      </div>
      </div>
    </div>
  )
}
