import React, { useCallback, useEffect, useState } from 'react'
import { BrowserRouter, HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import { onAuthStateChanged, signOut } from 'firebase/auth'
import { doc, onSnapshot, setDoc, updateDoc, increment, serverTimestamp } from 'firebase/firestore'
import { auth, db } from './firebase'
import { getDb, getPromptCurrentContent } from './lib/db'
import { normalizeText, toTimestamp, sortLinks, sortCartItems, formatClock } from './lib/appHelpers'
import { isOwnItem, isSharedItem } from './lib/itemLabels'
import { itemsToBuy } from './lib/cart'
import { useTimer } from './lib/useTimer'
import { useReminderAlerts } from './lib/useReminderAlerts'
import { activeReminders, inTabOrder } from './lib/reminders'
import { canRestore, deleteWithUndo } from './lib/undo'
import UndoMessage from '../../teno-web/src/components/UndoMessage'
import LoginPage from './pages/LoginPage'
import DashboardPage from './pages/DashboardPage'
import SettingsPage from './pages/SettingsPage'
import { isPopup } from './browserTab'
import { setupTypingCaret } from '../sm/typingCaret'
import AlertBanner from '../../teno-web/src/components/AlertBanner'
import { getUiConfig } from '../../teno-web/src/utils/uiConfig'
import { DEFAULT_FEATURE_FLAGS, isEnabled as isFlagEnabled, resolveFlags } from '../../teno-web/src/utils/featureFlags'

const TAB_INDEX = {
  links: 0,
  cart: 1,
  reminders: 2,
  prompts: 3,
  timer: 4,
}

// Inside Chrome only index.html exists, so a path such as /app would break on reload
const Router = isPopup() ? HashRouter : BrowserRouter

// The extension has the minimalist style only
const ui = getUiConfig('minimal')

function App() {
  const [user, setUser] = useState(null)
  const [loadingAuth, setLoadingAuth] = useState(true)
  const [activeTab, setActiveTab] = useState(TAB_INDEX.links)
  const [terminalVisible, setTerminalVisible] = useState(false)
  const [linksFormToken, setLinksFormToken] = useState(0)
  const [cartFormToken, setCartFormToken] = useState(0)
  const [savedLinks, setSavedLinks] = useState([])
  const [cartItems, setCartItems] = useState([])
  const [reminders, setReminders] = useState([])
  const [prompts, setPrompts] = useState([]) // `content` is the text of the current version
  const [favoritesRowCount, setFavoritesRowCount] = useState(2)
  const [flags, setFlags] = useState(DEFAULT_FEATURE_FLAGS)
  const isEnabled = useCallback((key) => isFlagEnabled(flags, key), [flags])

  const isNewSchema = flags.new_db_schema === true
  const dbApi = React.useMemo(() => getDb(user?.uid, isNewSchema), [user?.uid, isNewSchema])

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser)
      setLoadingAuth(false)
    })

    return unsubscribe
  }, [])

  useEffect(() => setupTypingCaret(), [])

  useEffect(() => {
    if (!user) {
      setFavoritesRowCount(2)
      return undefined
    }

    const settingsRef = doc(db, 'users', user.uid, 'settings', 'ui')

    const unsubSettings = onSnapshot(settingsRef, (snapshot) => {
      const nextValue = Number(snapshot.data()?.favoritesRowCount)
      const clampedValue = Number.isFinite(nextValue) ? Math.max(1, Math.min(3, Math.floor(nextValue))) : 2
      setFavoritesRowCount(clampedValue)
    })

    return () => {
      unsubSettings()
    }
  }, [user])

  useEffect(() => {
    const flagsRef = doc(db, 'system_config', 'feature_flags')

    const unsubFlags = onSnapshot(flagsRef, (snapshot) => {
      setFlags(resolveFlags(snapshot.data()))
    }, (error) => {
      console.error('[FeatureFlags] Firestore listener error:', error)
    })

    return unsubFlags
  }, [])

  useEffect(() => {
    if (!dbApi) {
      setSavedLinks([])
      setCartItems([])
      setReminders([])
      setPrompts([])
      return undefined
    }

    const unsubLinks = isEnabled('links') ? dbApi.subscribeLinks((snapshot) => {
      const data = snapshot.docs.map((item) => ({ id: item.id, ...item.data() }))
      setSavedLinks(sortLinks(data))
    }) : null

    const unsubCart = isEnabled('cart') ? dbApi.subscribeCart((snapshot) => {
      const data = snapshot.docs.map((item) => ({ id: item.id, ...item.data() }))
      setCartItems(sortCartItems(itemsToBuy(data)))
    }) : null

    const unsubReminders = isEnabled('reminders') ? dbApi.subscribeReminders((snapshot) => {
      const data = snapshot.docs.map((item) => ({ id: item.id, ...item.data() }))
      setReminders(inTabOrder(activeReminders(data)))
    }) : null

    const unsubPrompts = isEnabled('prompts') ? dbApi.subscribePrompts((snapshot) => {
      const data = snapshot.docs.map((item) => ({ id: item.id, ...item.data() }))
      setPrompts(data
        .map((prompt) => ({ ...prompt, content: getPromptCurrentContent(prompt) }))
        .sort((a, b) => normalizeText(a.title).localeCompare(normalizeText(b.title))))
    }) : null

    return () => {
      if (unsubLinks) unsubLinks()
      if (unsubCart) unsubCart()
      if (unsubReminders) unsubReminders()
      if (unsubPrompts) unsubPrompts()
    }
  }, [dbApi, isEnabled])

  const timerTabIndex = Object.keys(TAB_INDEX).filter((id) => isEnabled(id)).indexOf('timer')
  const { timerApi, finished, dismissFinished } = useTimer({
    uid: user?.uid,
    enabled: isEnabled('timer'),
    fastTick: terminalVisible || activeTab === timerTabIndex,
  })

  const handleLogout = async () => {
    try {
      await signOut(auth)
    } catch (error) {
      console.error(error)
    }
  }

  const requestOpenLinksForm = () => setLinksFormToken((value) => value + 1)
  const requestOpenCartForm = () => setCartFormToken((value) => value + 1)

  const recordLinkOpen = async ({ collectionName, link }) => {
    // Opens of someone else's shared link are not counted: the count belongs to its owner
    if (!dbApi || !link?.id || !isOwnItem(link, user?.uid)) return

    try {
      await dbApi.updateEntry(collectionName, link.id, {
        clickCount: increment(1),
        lastClickedAt: serverTimestamp(),
      })
    } catch (error) {
      console.error('Failed to record link open:', error)
    }
  }

  const updateFavoritesRowCount = async (nextValue) => {
    const parsedValue = Math.max(1, Math.min(3, Number(nextValue) || 2))
    setFavoritesRowCount(parsedValue)

    if (!dbApi) return { ok: false, message: 'no active user.' }

    try {
      await dbApi.updateUiSettings({ favoritesRowCount: parsedValue })
      return { ok: true, message: 'settings saved.' }
    } catch (error) {
      console.error('Failed to save settings:', error)
      return { ok: false, message: 'failed to save settings.' }
    }
  }

  const addReminder = async (text) => {
    const cleanText = text.trim()
    if (!dbApi || !cleanText) {
      return { ok: false, message: 'reminder text is required.' }
    }

    await dbApi.addReminder({
      text: cleanText,
      label: ''
    })

    return { ok: true, message: 'reminder added.' }
  }

  const completeReminderByIndex = async (index) => {
    if (!dbApi) return { ok: false, message: 'no active user.' }

    const reminder = reminders[index]
    if (!reminder) {
      return { ok: false, message: `reminder not found at index ${index}.` }
    }

    try {
      await dbApi.completeReminder(reminder.id)
    } catch (error) {
      console.error('Failed to complete reminder:', error)
      return { ok: false, message: 'could not save, try again.' }
    }
    return { ok: true, message: `reminder ${index} completed.` }
  }

  const deleteAllReminders = async () => {
    if (!dbApi) return { ok: false, message: 'no active user.' }

    // Reminders in shared labels belong to other people's lists as well, so they stay
    const own = reminders.filter((reminder) => !isSharedItem(reminder))
    if (own.length === 0) return { ok: true, message: reminders.length === 0 ? 'no active reminders.' : 'only shared reminders left. those stay.' }

    const ok = await deleteWithUndo({
      count: own.length,
      remove: () => dbApi.deleteAllReminders(own.map(r => r.id)),
      restore: () => dbApi.restoreReminders(own),
    })
    return ok ? { ok, message: '\\o/ BOOM' } : { ok, message: 'could not delete, try again.' }
  }

  const deleteLinkByNickname = async (nickname) => {
    if (!dbApi) return { ok: false, message: 'no active user.' }

    const target = savedLinks.find((item) => normalizeText(item.nickname) === normalizeText(nickname))
    if (!target) {
      return { ok: false, message: `link not found: ${nickname}` }
    }

    const ok = await deleteWithUndo({
      name: target.nickname,
      remove: () => dbApi.deleteLink(target.id),
      restore: canRestore(target, user.uid) ? () => dbApi.restoreEntries('saved_links', [target]) : undefined,
    })
    return ok ? { ok, message: `deleted link: ${target.nickname}` } : { ok, message: 'could not delete, try again.' }
  }

  const deleteCartItemByNickname = async (nickname) => {
    if (!dbApi) return { ok: false, message: 'no active user.' }

    const target = cartItems.find((item) => normalizeText(item.title || item.nickname) === normalizeText(nickname))
    if (!target) {
      return { ok: false, message: `cart item not found: ${nickname}` }
    }

    const name = target.title || target.nickname
    const ok = await deleteWithUndo({
      name,
      remove: () => dbApi.deleteCartItem(target.id),
      restore: canRestore(target, user.uid) ? () => dbApi.restoreEntries('cart_items', [target]) : undefined,
    })
    return ok ? { ok, message: `deleted cart item: ${name}` } : { ok, message: 'could not delete, try again.' }
  }

  const dueAlert = useReminderAlerts({
    uid: user?.uid,
    reminders,
    words: ui.due.alert,
    enabled: isEnabled('reminders') && isEnabled('reminderAlerts'),
  })

  const alerts = [finished && {
    id: 'timer',
    text: (finished.closed ? ui.alerts.timerFinishedClosed : ui.alerts.timerFinished).replace('{time}', formatClock(finished.at)),
    onDismiss: dismissFinished,
  }, dueAlert && { id: 'reminders', text: dueAlert.text, onDismiss: dueAlert.dismiss }].filter(Boolean)

  if (loadingAuth) {
    return <div style={{ padding: '2rem', textAlign: 'center', color: '#666' }}>Loading...</div>
  }

  return (
    <>
      <AlertBanner alerts={alerts} />
      <UndoMessage uid={user?.uid} />
      <Router>
        <Routes>
          <Route path="/" element={<Navigate to={user ? '/app' : '/login'} replace />} />
          <Route path="/login" element={<LoginPage user={user} loadingAuth={loadingAuth} canRegister={isEnabled('signup')} />} />
          <Route
            path="/app"
            element={
              user ? (
                <DashboardPage
                  user={user}
                  onLogout={handleLogout}
                  activeTab={activeTab}
                  setActiveTab={setActiveTab}
                  terminalVisible={terminalVisible}
                  setTerminalVisible={setTerminalVisible}
                  savedLinks={savedLinks}
                  cartItems={cartItems}
                  reminders={reminders}
                  prompts={prompts}
                  favoritesRowCount={favoritesRowCount}
                  linksFormToken={linksFormToken}
                  cartFormToken={cartFormToken}
                  requestOpenLinksForm={requestOpenLinksForm}
                  requestOpenCartForm={requestOpenCartForm}
                  deleteLinkByNickname={deleteLinkByNickname}
                  deleteCartItemByNickname={deleteCartItemByNickname}
                  addReminder={addReminder}
                  completeReminderByIndex={completeReminderByIndex}
                  deleteAllReminders={deleteAllReminders}
                  recordLinkOpen={recordLinkOpen}
                  dbApi={dbApi}
                  timerApi={timerApi}
                  isEnabled={isEnabled}
                />
              ) : (
                <Navigate to="/login" replace />
              )
            }
          />
          <Route
            path="/settings"
            element={
              user ? (
                <SettingsPage
                  user={user}
                  savedLinks={savedLinks}
                  cartItems={cartItems}
                  reminders={reminders}
                  favoritesRowCount={favoritesRowCount}
                  onFavoritesRowCountChange={updateFavoritesRowCount}
                  onLogout={handleLogout}
                  dbApi={dbApi}
                />
              ) : (
                <Navigate to="/login" replace />
              )
            }
          />
          <Route path="*" element={<Navigate to={user ? '/app' : '/login'} replace />} />
        </Routes>
      </Router>
    </>
  )
}

export default App
