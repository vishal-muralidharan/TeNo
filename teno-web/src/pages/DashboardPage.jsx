import React, { useEffect, useRef, useState } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import LinkStorer from '../components/LinkStorer'
import Reminders from '../components/Reminders'
import PromptsTab from '../components/PromptsTab'
import Timer from '../components/Timer'
import Terminal from '../components/Terminal'
import { useTheme } from '../ThemeContext'
import { getUiConfig } from '../utils/uiConfig'
import ConfirmModal from '../components/ConfirmModal'
import { useFeatureFlags } from '../FeatureFlagContext'

export default function DashboardPage({
  user,
  onLogout,
  activeTab,
  setActiveTab,
  terminalVisible,
  setTerminalVisible,
  savedLinks,
  cartItems,
  reminders,
  prompts,
  favoritesRowCount,
  linksFormToken,
  cartFormToken,
  requestOpenLinksForm,
  requestOpenCartForm,
  deleteLinkByNickname,
  deleteCartItemByNickname,
  addReminder,
  completeReminderByIndex,
  deleteAllReminders,
  recordLinkOpen,
  dbApi,
  timerApi,
}) {
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false)
  const [terminalHeight, setTerminalHeight] = useState(280)
  const appContainerRef = useRef(null)
  const navigate = useNavigate()
  const location = useLocation()
  const { styleMode } = useTheme()
  const ui = getUiConfig(styleMode)
  const { isEnabled } = useFeatureFlags()

  const tabs = [
    isEnabled('links')     && { id: 'links',     label: ui.tabs.links,     component: <LinkStorer collectionName="saved_links" title="Saved Links" user={user} dbApi={dbApi} openFormSignal={linksFormToken} onLinkOpen={recordLinkOpen} /> },
    isEnabled('cart')      && { id: 'cart',      label: ui.tabs.cart,      component: <LinkStorer collectionName="cart_items" title="Cart" user={user} dbApi={dbApi} openFormSignal={cartFormToken} onLinkOpen={recordLinkOpen} /> },
    isEnabled('reminders') && { id: 'reminders', label: ui.tabs.reminders, component: <Reminders user={user} dbApi={dbApi} /> },
    isEnabled('prompts')   && { id: 'prompts',   label: ui.tabs.prompts,   component: <PromptsTab user={user} dbApi={dbApi} /> },
    isEnabled('timer')     && { id: 'timer',     label: ui.tabs.timer,     component: <Timer {...timerApi} styleMode={styleMode} /> },

  ].filter(Boolean)

  const handleTabSwitch = (index) => {
    if (activeTab === index) return
    setActiveTab(index)
  }

  useEffect(() => {
    if (location.state?.targetTab) {
      const targetIndex = tabs.findIndex(t => t.id === location.state.targetTab)
      if (targetIndex !== -1 && targetIndex !== activeTab) {
        setActiveTab(targetIndex)
        // Clear the state so it doesn't re-trigger on refresh
        navigate(location.pathname, { replace: true, state: {} })
      }
    }
  }, [location.state, tabs, activeTab, setActiveTab, navigate, location.pathname])

  // A feature that is switched off takes its tab away, so the open tab may be gone
  useEffect(() => {
    if (tabs.length > 0 && activeTab >= tabs.length) setActiveTab(0)
  }, [activeTab, tabs.length, setActiveTab])

  useEffect(() => {
    let focusTimer
    const focusApp = () => {
      clearTimeout(focusTimer)
      focusTimer = setTimeout(() => {
        if (appContainerRef.current) {
          appContainerRef.current.focus()
        }
        window.focus()
      }, 50)
    }

    focusApp()

    const visibilityListener = () => {
      if (document.visibilityState === 'visible') {
        focusApp()
      }
    }

    document.addEventListener('visibilitychange', visibilityListener)
    return () => {
      clearTimeout(focusTimer)
      document.removeEventListener('visibilitychange', visibilityListener)
    }
  }, [])

  useEffect(() => {
    const handleGlobalKeyDown = (event) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return
      if (event.target.tagName === 'INPUT' || event.target.tagName === 'TEXTAREA' || event.target.tagName === 'SELECT') return
      if (event.target.isContentEditable === true) return

      if (event.key.toLowerCase() === 's' && tabs.length > 0) {
        const nextIndex = (activeTab + 1) % tabs.length
        setActiveTab(nextIndex)
      }
    }

    window.addEventListener('keydown', handleGlobalKeyDown)
    return () => window.removeEventListener('keydown', handleGlobalKeyDown)
  }, [activeTab, tabs.length, setActiveTab])

  useEffect(() => {
    if (!terminalVisible) return undefined

    const handleOutsideTerminalClick = (event) => {
      if (event.target.closest('.terminal-shell')) return
      setTerminalVisible(false)
    }

    document.addEventListener('pointerdown', handleOutsideTerminalClick)
    return () => document.removeEventListener('pointerdown', handleOutsideTerminalClick)
  }, [terminalVisible, setTerminalVisible])

  return (
    <div
      className={`app-layout ${terminalVisible ? 'terminal-open' : ''} ${isEnabled('terminal') ? 'terminal-enabled' : ''}`}
      ref={appContainerRef}
      tabIndex={-1}
      style={{ outline: 'none', '--terminal-active-height': `${terminalHeight}px` }}
    >
      <header className="app-header">
        <div className="brand">
          <h1 className="brand-logo-text" onClick={() => { navigate('/app'); setActiveTab(0); }} style={{ cursor: 'pointer' }}>
            {ui.logo}
          </h1>
          <div className="topbar-actions">
            {isEnabled('settings') && (
              <button type="button" className="topbar-action-btn" onClick={() => navigate('/settings')}>
                {ui.icons.settings} {ui.nav.settings}
              </button>
            )}
          </div>
        </div>
      </header>

      <nav className="top-nav">
        {tabs.map((tab, idx) => (
          <button
            key={tab.id}
            className={activeTab === idx ? 'active' : ''}
            onClick={() => handleTabSwitch(idx)}
          >
            {tab.label}
          </button>
        ))}
      </nav>

      <main className="main-content slider-container">
        {tabs.map((tab, idx) => {
          let positionClass = 'slide-hidden'
          if (idx === activeTab) {
            positionClass = 'slide-active'
          } else if (idx < activeTab) {
            positionClass = 'slide-left'
          } else if (idx > activeTab) {
            positionClass = 'slide-right'
          }

          return (
            <div key={tab.id} className={`slide-pane ${positionClass}`} inert={idx !== activeTab}>
              {React.cloneElement(tab.component, {
                isActive: activeTab === idx,
                user,
                terminalVisible,
                terminalHeight,
              })}
            </div>
          )
        })}
      </main>

      {terminalVisible ? <div className="terminal-spacer" style={{ height: `${terminalHeight}px` }} aria-hidden="true" /> : null}

      {isEnabled('terminal') && (
        terminalVisible ? (
          <div className="terminal-layer">
            <Terminal
              user={user}
              activeTab={activeTab}
              setActiveTab={setActiveTab}
              tabIds={tabs.map((tab) => tab.id)}
              onExit={() => setTerminalVisible(false)}
              onHeightChange={setTerminalHeight}
              savedLinks={savedLinks}
              cartItems={cartItems}
              reminders={reminders}
              prompts={prompts}
              requestOpenLinksForm={requestOpenLinksForm}
              requestOpenCartForm={requestOpenCartForm}
              deleteLinkByNickname={deleteLinkByNickname}
              deleteCartItemByNickname={deleteCartItemByNickname}
              addReminder={addReminder}
              completeReminderByIndex={completeReminderByIndex}
              deleteAllReminders={deleteAllReminders}
              onLinkOpen={recordLinkOpen}
              timerApi={timerApi}
            />
          </div>
        ) : (
          <button
            type="button"
            className="terminal-reopen-bar"
            onClick={() => setTerminalVisible(true)}
          >
            {ui.terminal.reopenBar}
          </button>
        )
      )}

      {showLogoutConfirm && (
        <ConfirmModal
          message={ui.confirm.logout.message}
          confirmLabel={ui.confirm.logout.confirm}
          cancelLabel={ui.confirm.logout.cancel}
          onConfirm={() => { onLogout(); setShowLogoutConfirm(false) }}
          onCancel={() => setShowLogoutConfirm(false)}
        />
      )}
    </div>
  )
}
