import React, { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import LinkStorer from '../components/LinkStorer'
import Reminders from '../components/Reminders'
import Prompts from '../components/Prompts'
// Timer and Terminal are the web app's own components
import Timer from '../../../teno-web/src/components/Timer'
import Terminal from '../../../teno-web/src/components/Terminal'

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
  isEnabled = () => true,
}) {
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false)
  const [terminalHeight, setTerminalHeight] = useState(280)
  const appContainerRef = useRef(null)
  const navigate = useNavigate()

  const tabs = [
    isEnabled('links') && { id: 'links', label: 'Links', component: <LinkStorer collectionName="saved_links" title="Saved Links" onPendingAdd={() => setActiveTab(0)} user={user} dbApi={dbApi} openFormSignal={linksFormToken} favoritesRowCount={favoritesRowCount} onLinkOpen={recordLinkOpen} /> },
    isEnabled('cart') && { id: 'cart', label: 'Cart', component: <LinkStorer collectionName="cart_items" title="Cart" user={user} dbApi={dbApi} openFormSignal={cartFormToken} onLinkOpen={recordLinkOpen} /> },
    isEnabled('reminders') && { id: 'reminders', label: 'Reminders', component: <Reminders user={user} dbApi={dbApi} /> },
    isEnabled('prompts') && { id: 'prompts', label: 'Prompts', component: <Prompts user={user} dbApi={dbApi} /> },
    isEnabled('timer') && { id: 'timer', label: 'Timer', component: <Timer {...timerApi} /> },
  ].filter(Boolean)

  const showTerminal = terminalVisible && isEnabled('terminal')

  const handleTabSwitch = (index) => {
    if (activeTab === index) return
    setActiveTab(index)
  }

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
      if (event.target.tagName === 'INPUT' || event.target.tagName === 'TEXTAREA') return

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
      className={`app-layout ${showTerminal ? 'terminal-open' : ''}`}
      ref={appContainerRef}
      tabIndex={-1}
      style={{ outline: 'none', '--terminal-active-height': `${terminalHeight}px` }}
    >
      <header className="app-header">
        <div className="brand">
          <h1>teno</h1>
          <div className="topbar-actions">
            <button type="button" className="topbar-action-btn" onClick={() => navigate('/settings')}>
              settings
            </button>
            <button type="button" className="topbar-action-btn" onClick={() => setShowLogoutConfirm(true)}>
              logout
            </button>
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

      {showTerminal ? <div className="terminal-spacer" style={{ height: `${terminalHeight}px` }} aria-hidden="true" /> : null}

      {showTerminal ? (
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
      ) : isEnabled('terminal') && (
        <button
          type="button"
          className="terminal-reopen-bar"
          onClick={() => setTerminalVisible(true)}
        >
          $_ terminal hidden. type to reopen.
        </button>
      )}

      {showLogoutConfirm && (
        <div className="custom-modal-overlay">
          <div className="custom-modal">
            <p style={{ marginBottom: '16px' }}>confirm log out?</p>
            <div className="modal-actions">
              <button type="button" onClick={() => setShowLogoutConfirm(false)}>Cancel</button>
              <button type="button" className="btn-primary" onClick={() => { onLogout(); setShowLogoutConfirm(false) }}>Log out</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
