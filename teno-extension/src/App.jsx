import React, { useEffect, useState } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { onAuthStateChanged, signOut } from 'firebase/auth'
import { doc, onSnapshot, setDoc, updateDoc, increment, serverTimestamp } from 'firebase/firestore'
import { auth, db } from './firebase'
import { getDb } from './lib/db'
import { normalizeText, toTimestamp, sortLinks, sortCartItems, sortReminders, formatClock } from './lib/appHelpers'
import { useTimer } from './lib/useTimer'
import { useReminderAlerts } from './lib/useReminderAlerts'
import { activeReminders } from './lib/reminders'
import LoginPage from './pages/LoginPage'
import DashboardPage from './pages/DashboardPage'
import SettingsPage from './pages/SettingsPage'
import { setupTypingCaret } from '../sm/typingCaret'
import AlertBanner from '../../teno-web/src/components/AlertBanner'
import { getUiConfig } from '../../teno-web/src/utils/uiConfig'

const TAB_INDEX = {
  links: 0,
  cart: 1,
  reminders: 2,
  prompts: 3,
  timer: 4,
}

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
  const [favoritesRowCount, setFavoritesRowCount] = useState(2)
  const [flags, setFlags] = useState({})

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
      setFlags({ new_db_schema: snapshot.data()?.new_db_schema === true })
    })

    return unsubFlags
  }, [])

  useEffect(() => {
    if (!dbApi) {
      setSavedLinks([])
      setCartItems([])
      setReminders([])
      return undefined
    }

    const unsubLinks = dbApi.subscribeLinks((snapshot) => {
      const data = snapshot.docs.map((item) => ({ id: item.id, ...item.data() }))
      setSavedLinks(sortLinks(data))
    })

    const unsubCart = dbApi.subscribeCart((snapshot) => {
      const data = snapshot.docs.map((item) => ({ id: item.id, ...item.data() }))
      setCartItems(sortCartItems(data))
    })

    const unsubReminders = dbApi.subscribeReminders((snapshot) => {
      const data = snapshot.docs.map((item) => ({ id: item.id, ...item.data() }))
      setReminders(sortReminders(activeReminders(data)))
    })

    return () => {
      unsubLinks()
      unsubCart()
      unsubReminders()
    }
  }, [dbApi])

  const { timerApi, finished, dismissFinished } = useTimer({
    uid: user?.uid,
    fastTick: terminalVisible || activeTab === TAB_INDEX.timer,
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
    if (!dbApi || !link?.id) return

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

    await dbApi.deleteAllReminders(reminders.map(r => r.id))
    return { ok: true, message: '\\o/ BOOM' }
  }

  const deleteLinkByNickname = async (nickname) => {
    if (!dbApi) return { ok: false, message: 'no active user.' }

    const target = savedLinks.find((item) => normalizeText(item.nickname) === normalizeText(nickname))
    if (!target) {
      return { ok: false, message: `link not found: ${nickname}` }
    }

    await dbApi.deleteLink(target.id)
    return { ok: true, message: `deleted link: ${target.nickname}` }
  }

  const deleteCartItemByNickname = async (nickname) => {
    if (!dbApi) return { ok: false, message: 'no active user.' }

    const target = cartItems.find((item) => normalizeText(item.title || item.nickname) === normalizeText(nickname))
    if (!target) {
      return { ok: false, message: `cart item not found: ${nickname}` }
    }

    await dbApi.deleteCartItem(target.id)
    return { ok: true, message: `deleted cart item: ${target.title || target.nickname}` }
  }

  const dueAlert = useReminderAlerts({
    uid: user?.uid,
    reminders,
    words: ui.due.alert,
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
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Navigate to={user ? '/app' : '/login'} replace />} />
          <Route path="/login" element={<LoginPage user={user} loadingAuth={loadingAuth} />} />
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
      </BrowserRouter>
    </>
  )
}

export default App
