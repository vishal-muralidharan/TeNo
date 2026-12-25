import React, { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { EmailAuthProvider, reauthenticateWithCredential, updatePassword } from 'firebase/auth'
import { auth } from '../firebase'
import { useTheme } from '../ThemeContext'
import { getUiConfig } from '../utils/uiConfig'
import { useFeatureFlags } from '../FeatureFlagContext'
import { deleteUserAccount } from '../api/user'
import { isStrongPassword, PASSWORD_POLICY_MESSAGE } from '../lib/password'
import ConfirmModal from '../components/ConfirmModal'
import ImportSection from '../components/ImportSection'
import NameSetting from '../components/NameSetting'
import LegalValue from '../components/LegalValue'
import { LEGAL_CONTACTS } from '../lib/legal'

const normalizeLabel = (value) => (value || '').trim().toLowerCase()
const getDisplayName = (item) => item.nickname || item.title || item.url || 'untitled'
const getItemClickCount = (item) => Number(item.clickCount || 0)

const countUniqueLabels = (items) => {
  const labels = new Set()
  items.forEach((item) => {
    const label = normalizeLabel(item.label)
    if (label) labels.add(label)
  })
  return labels.size
}

export default function SettingsPage({
  user,
  savedLinks = [],
  cartItems = [],
  reminders = [],
  onLogout,
  dbApi,
}) {
  const navigate = useNavigate()
  const [isPasswordModalOpen, setIsPasswordModalOpen] = useState(false)
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmNewPassword, setConfirmNewPassword] = useState('')
  const [passwordStatus, setPasswordStatus] = useState('')
  const [passwordError, setPasswordError] = useState('')
  const [isSavingPassword, setIsSavingPassword] = useState(false)
  const [showSignOutConfirm, setShowSignOutConfirm] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)
  const [deleteConfirmText, setDeleteConfirmText] = useState('')
  const [deletePassword, setDeletePassword] = useState('')
  const [deleteError, setDeleteError] = useState('')
  const allItems = [...savedLinks, ...cartItems]
  
  const { theme, styleMode, setTheme, setStyleMode } = useTheme()
  const ui = getUiConfig(styleMode)
  const { isEnabled } = useFeatureFlags()
  const isModern = styleMode === 'modern'

  const getToggleContainerStyle = () => ({
    display: 'flex',
    gap: styleMode === 'modern' ? '4px' : '0',
    backgroundColor: styleMode === 'modern' ? 'var(--bg-surface-hover)' : 'transparent',
    padding: styleMode === 'modern' ? '4px' : '0',
    borderRadius: styleMode === 'modern' ? '24px' : '0',
    border: styleMode === 'minimal' ? '1px solid var(--border-color)' : 'none',
    width: '100%',
    overflow: 'hidden'
  });

  const getToggleBtnStyle = (isActive, isLast = false) => ({
    flex: 1,
    padding: '8px 16px',
    border: 'none',
    borderRight: styleMode === 'minimal' && !isLast ? '1px solid var(--border-color)' : 'none',
    backgroundColor: isActive 
      ? (styleMode === 'modern' ? 'var(--bg-surface)' : 'var(--text-primary)') 
      : 'transparent',
    color: isActive 
      ? (styleMode === 'modern' ? 'var(--text-primary)' : 'var(--bg-app)') 
      : 'var(--text-muted)',
    borderRadius: styleMode === 'modern' ? '20px' : '0',
    cursor: 'pointer',
    fontWeight: isActive ? '600' : '400',
    transition: 'all 0.2s ease',
    boxShadow: isActive && styleMode === 'modern' ? 'var(--shadow-card)' : 'none',
    fontFamily: 'inherit',
    fontSize: '0.9rem'
  });

  const labelStats = allItems.reduce((accumulator, item) => {
    const label = normalizeLabel(item.label)
    if (!label) return accumulator

    const nextCount = getItemClickCount(item)
    const current = accumulator.get(label) || { label, clickCount: 0 }
    accumulator.set(label, {
      label,
      clickCount: current.clickCount + nextCount,
    })
    return accumulator
  }, new Map())

  const labelStatList = [...labelStats.values()].sort((a, b) => b.clickCount - a.clickCount || a.label.localeCompare(b.label))
  const sortedSavedLinks = [...savedLinks].sort((a, b) => {
    const clickA = Number(a.clickCount || 0)
    const clickB = Number(b.clickCount || 0)
    if (clickA !== clickB) return clickB - clickA

    return getDisplayName(a).localeCompare(getDisplayName(b))
  })
  const topClickedLink = [...allItems].sort((a, b) => getItemClickCount(b) - getItemClickCount(a))[0] || null
  const topClickedLabel = labelStatList[0] || null
  const totalClicks = allItems.reduce((sum, item) => sum + getItemClickCount(item), 0)
  const topClickedLinkCount = topClickedLink ? getItemClickCount(topClickedLink) : 0
  const topClickedLabelCount = topClickedLabel ? topClickedLabel.clickCount : 0

  const handlePasswordChange = async (event) => {
    event.preventDefault()

    if (!currentPassword || !newPassword || !confirmNewPassword) {
      setPasswordError('fill in all password fields.')
      setPasswordStatus('')
      return
    }

    if (newPassword !== confirmNewPassword) {
      setPasswordError('new passwords do not match.')
      setPasswordStatus('')
      return
    }

    if (!isStrongPassword(newPassword)) {
      setPasswordError(PASSWORD_POLICY_MESSAGE.toLowerCase())
      setPasswordStatus('')
      return
    }

    if (!user?.email) {
      setPasswordError('current account email is unavailable.')
      setPasswordStatus('')
      return
    }

    try {
      setIsSavingPassword(true)
      setPasswordError('')
      setPasswordStatus('')

      const credential = EmailAuthProvider.credential(user.email, currentPassword)
      await reauthenticateWithCredential(auth.currentUser, credential)
      await updatePassword(auth.currentUser, newPassword)

      setPasswordStatus('password updated.')
      setCurrentPassword('')
      setNewPassword('')
      setConfirmNewPassword('')
    } catch (error) {
      console.error(error)
      setPasswordError(error?.code === 'auth/wrong-password' ? 'current password is incorrect.' : (error?.message || 'failed to update password.'))
      setPasswordStatus('')
    } finally {
      setIsSavingPassword(false)
    }
  }

  const openPasswordModal = () => {
    setPasswordError('')
    setPasswordStatus('')
    setCurrentPassword('')
    setNewPassword('')
    setConfirmNewPassword('')
    setIsPasswordModalOpen(true)
  }

  const closePasswordModal = () => {
    setIsPasswordModalOpen(false)
    setPasswordError('')
    setPasswordStatus('')
    setCurrentPassword('')
    setNewPassword('')
    setConfirmNewPassword('')
  }

  const handleDeleteAccount = async () => {
    if (deleteConfirmText !== 'DELETE') return;
    setIsDeleting(true);
    setDeleteError('');
    try {
      await deleteUserAccount(deletePassword);
      onLogout(); // Triggers sign out and redirects to login
    } catch (error) {
      console.error(error);
      setDeleteError(
        error?.code === 'auth/wrong-password' || error?.code === 'auth/invalid-credential'
          ? 'current password is incorrect.'
          : error?.message === 'recent-login-required'
            ? 'your sign-in is too old. log out, log in again, then delete your account.'
            : 'failed to delete account: ' + error.message
      );
      setIsDeleting(false);
    }
  }

  return (
    <div className="app-layout settings-layout">
      <header className="app-header">
        <div className="brand">
          <h1 className="brand-logo-text" onClick={() => navigate('/app')} style={{ cursor: 'pointer' }}>{ui.logo}</h1>
          <div className="topbar-actions">
              <button type="button" className="topbar-action-btn" onClick={() => navigate('/app')}>
                {ui.icons.back} {ui.nav.back}
              </button>
            </div>
        </div>
      </header>

      <main className="settings-page">
        <div className="settings-shell">
        <section className="settings-grid">
          <article className="settings-card">
            <h3>{ui.settings.appearance}</h3>
            <div className="settings-kv" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: '16px', borderBottom: 'none' }}>
              <div style={{ width: '100%' }}>
                <span style={{ marginBottom: '8px', display: 'block', color: 'var(--text-muted)' }}>{ui.settings.themeLabel}</span>
                <div style={getToggleContainerStyle()}>
                  <button
                    type="button"
                    style={getToggleBtnStyle(theme === 'dark')}
                    aria-pressed={theme === 'dark'}
                    onClick={() => setTheme('dark')}
                  >
                    {ui.settings.themeDark}
                  </button>
                  <button
                    type="button"
                    style={getToggleBtnStyle(theme === 'light')}
                    aria-pressed={theme === 'light'}
                    onClick={() => setTheme('light')}
                  >
                    {ui.settings.themeLight}
                  </button>
                  <button
                    type="button"
                    style={getToggleBtnStyle(theme === 'system', true)}
                    aria-pressed={theme === 'system'}
                    onClick={() => setTheme('system')}
                  >
                    {ui.settings.themeSystem}
                  </button>
                </div>
              </div>
              {isEnabled('modernTheme') && (
                <div style={{ width: '100%' }}>
                  <span style={{ marginBottom: '8px', display: 'block', color: 'var(--text-muted)' }}>{ui.settings.styleModeLabel}</span>
                  <div style={getToggleContainerStyle()}>
                    <button
                      type="button"
                      style={getToggleBtnStyle(styleMode === 'minimal')}
                      onClick={() => setStyleMode('minimal')}
                    >
                      {ui.settings.styleMinimal}
                    </button>
                    <button
                      type="button"
                      style={getToggleBtnStyle(styleMode === 'modern', true)}
                      onClick={() => setStyleMode('modern')}
                    >
                      {ui.settings.styleModern}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </article>

          <article className="settings-card">
            <h3>{ui.settings.account}</h3>
            <div className="settings-kv">
              <span>email</span>
              <strong>{user?.email || 'unknown'}</strong>
            </div>
            <NameSetting user={user} styleMode={styleMode} />
            {isEnabled('changePassword') && (
              <button type="button" className="settings-password-trigger" onClick={openPasswordModal}>{ui.settings.changePassword}</button>
            )}
          </article>

          <article className="settings-card">
            <h3>{ui.settings.summary}</h3>
            {isEnabled('links') && <div className="settings-kv"><span>saved links</span><strong>{savedLinks.length}</strong></div>}
            {isEnabled('cart') && <div className="settings-kv"><span>cart links</span><strong>{cartItems.length}</strong></div>}
            {isEnabled('reminders') && <div className="settings-kv"><span>reminders</span><strong>{reminders.length}</strong></div>}
            <div className="settings-kv"><span>unique labels</span><strong>{countUniqueLabels(allItems)}</strong></div>
            <div className="settings-kv"><span>total clicks</span><strong>{totalClicks}</strong></div>
          </article>
        </section>

      {isEnabled('clickStats') && (
        <section className="settings-card settings-wide-card" style={{ marginTop: '24px' }}>
          <h3>{ui.settings.clickStats}</h3>

          {/* Compact top-line stats */}
          <div style={{ display: 'flex', gap: '24px', flexWrap: 'wrap', marginBottom: '4px' }}>
            <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
              top link:{' '}
              <strong style={{ color: 'var(--text-primary)' }}>
                {topClickedLinkCount > 0 ? `${getDisplayName(topClickedLink)} (${topClickedLinkCount})` : '—'}
              </strong>
            </span>
            <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
              top label:{' '}
              <strong style={{ color: 'var(--text-primary)' }}>
                {topClickedLabelCount > 0 ? `${topClickedLabel.label} (${topClickedLabelCount})` : '—'}
              </strong>
            </span>
          </div>

          {/* Dense Masonry Lists */}
          <div className="settings-stats-cols">
            {isEnabled('links') && (
              <>
                <p className="settings-stats-col-title">saved links</p>
                {sortedSavedLinks.length === 0 ? (
                  <p className="settings-empty" style={{ breakInside: 'avoid' }}>none yet.</p>
                ) : (
                  sortedSavedLinks.map((item) => (
                    <div key={item.id} className="settings-dense-row">
                      <span>{`${getDisplayName(item)}${item.label ? ` · ${item.label}` : ''}`}</span>
                      <strong>{getItemClickCount(item)}</strong>
                    </div>
                  ))
                )}
              </>
            )}

            {isEnabled('cart') && (
              <>
                <p className="settings-stats-col-title">cart</p>
                {cartItems.length === 0 ? (
                  <p className="settings-empty" style={{ breakInside: 'avoid' }}>none yet.</p>
                ) : (
                  cartItems.map((item) => (
                    <div key={item.id} className="settings-dense-row">
                      <span>{getDisplayName(item)}</span>
                      <strong>{getItemClickCount(item)}</strong>
                    </div>
                  ))
                )}
              </>
            )}

            <>
              <p className="settings-stats-col-title">labels</p>
              {labelStatList.length === 0 ? (
                <p className="settings-empty" style={{ breakInside: 'avoid' }}>none yet.</p>
              ) : (
                labelStatList.map((item) => (
                  <div key={item.label} className="settings-dense-row">
                    <span>{item.label}</span>
                    <strong>{item.clickCount}</strong>
                  </div>
                ))
              )}
            </>
          </div>
        </section>
      )}

        <section style={{ display: 'flex', flexDirection: 'column', gap: '24px', marginTop: '24px' }}>
          {isEnabled('importData') && <ImportSection dbApi={dbApi} styleMode={styleMode} />}

          <article className="settings-card">
            <button type="button" className="btn-primary" style={{ width: '100%' }} onClick={() => setShowSignOutConfirm(true)}>
              {ui.settings.signOutBtn}
            </button>
          </article>

          <article className="settings-card">
            <h3>{ui.settings.contact}</h3>
            <p style={{ fontSize: '0.9rem', color: 'var(--text-muted)', marginTop: '12px' }}>
              Need help? Reach out to us at <LegalValue value={LEGAL_CONTACTS.supportEmail} todo="verify support email" email />.
            </p>
          </article>

          <article className="settings-card">
            <h3>{ui.settings.legalPrivacy}</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginTop: '12px' }}>
              <Link to="/terms" style={{ color: 'var(--text-primary)', textDecoration: 'underline' }}>Terms of Service</Link>
              <Link to="/privacy" style={{ color: 'var(--text-primary)', textDecoration: 'underline' }}>Privacy Policy</Link>
              <Link to="/terms-and-conditions" style={{ color: 'var(--text-primary)', textDecoration: 'underline' }}>Terms and Conditions</Link>
              <Link to="/dpdp" style={{ color: 'var(--text-primary)', textDecoration: 'underline' }}>{ui.settings.dpdpTitle}</Link>
            </div>
          </article>

          <article className="settings-card" style={{ border: '1px solid var(--color-danger)' }}>
            <h3 style={{ color: 'var(--color-danger)' }}>{ui.settings.dangerZone}</h3>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '16px' }}>
              Deleting your account is irreversible. All your data will be permanently removed.
            </p>
            <input 
              id="delete-confirm"
              name="delete-confirm"
              type="text" 
              placeholder="Type DELETE to confirm" 
              value={deleteConfirmText}
              onChange={(e) => setDeleteConfirmText(e.target.value)}
              style={{ width: '100%', padding: '8px', marginBottom: '16px', background: 'var(--bg-app)', color: 'var(--text-primary)', border: '1px solid var(--border-color)', borderRadius: '4px' }}
            />
            <input
              id="delete-password"
              name="delete-password"
              type="password"
              placeholder="Your password"
              aria-label="password to confirm deletion"
              autoComplete="current-password"
              value={deletePassword}
              onChange={(e) => setDeletePassword(e.target.value)}
              style={{ width: '100%', padding: '8px', marginBottom: '16px', background: 'var(--bg-app)', color: 'var(--text-primary)', border: '1px solid var(--border-color)', borderRadius: '4px' }}
            />
            {deleteError && (
              <p role="alert" style={{ fontSize: '0.85rem', color: 'var(--color-danger)', marginBottom: '16px' }}>{deleteError}</p>
            )}
            <button
              type="button"
              className="btn-primary"
              disabled={deleteConfirmText !== 'DELETE' || !deletePassword || isDeleting}
              onClick={handleDeleteAccount}
              style={{ width: '100%', background: 'var(--color-danger)', color: 'white', opacity: (deleteConfirmText !== 'DELETE' || !deletePassword || isDeleting) ? 0.5 : 1, cursor: (deleteConfirmText !== 'DELETE' || !deletePassword || isDeleting) ? 'not-allowed' : 'pointer' }}
            >
              {isDeleting ? 'Deleting...' : 'Delete Account'}
            </button>
          </article>
        </section>
        </div>
      </main>

      {isPasswordModalOpen && (
        <div className="custom-modal-overlay">
          <div className="custom-modal settings-password-modal">
            <p style={{ marginBottom: '16px' }}>change password</p>
            <form onSubmit={handlePasswordChange} className="input-group">
              <input
                id="current-password"
                name="current-password"
                type="password"
                placeholder="current password"
                value={currentPassword}
                onChange={(event) => setCurrentPassword(event.target.value)}
                autoComplete="current-password"
              />
              <input
                id="new-password"
                name="new-password"
                type="password"
                placeholder="new password"
                value={newPassword}
                onChange={(event) => setNewPassword(event.target.value)}
                autoComplete="new-password"
              />
              <input
                id="confirm-new-password"
                name="confirm-new-password"
                type="password"
                placeholder="confirm new password"
                value={confirmNewPassword}
                onChange={(event) => setConfirmNewPassword(event.target.value)}
                autoComplete="new-password"
              />
              {passwordError && <p className="settings-feedback settings-feedback-error">{passwordError}</p>}
              {passwordStatus && <p className="settings-feedback settings-feedback-success">{passwordStatus}</p>}
              <div className="modal-actions" style={{ marginTop: '4px' }}>
                <button type="button" onClick={closePasswordModal}>cancel</button>
                <button type="submit" className="btn-primary" disabled={isSavingPassword}>{isSavingPassword ? 'saving...' : 'save'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showSignOutConfirm && (
        <ConfirmModal
          message="Sign out? You'll need to sign in again to continue."
          confirmLabel="Sign out"
          cancelLabel="Cancel"
          onConfirm={() => { onLogout(); setShowSignOutConfirm(false) }}
          onCancel={() => setShowSignOutConfirm(false)}
        />
      )}
    </div>
  )
}
