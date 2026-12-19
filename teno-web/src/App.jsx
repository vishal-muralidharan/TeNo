import React, { useEffect, useState } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { onAuthStateChanged, signOut } from 'firebase/auth'
import { collection, query, doc, onSnapshot, addDoc, deleteDoc, setDoc, updateDoc, increment } from 'firebase/firestore'
import { auth, db } from './firebase'
import LoginPage from './pages/LoginPage'
import DashboardPage from './pages/DashboardPage'
import SettingsPage from './pages/SettingsPage'
import JoinSharedLabelPage from './pages/JoinSharedLabelPage'
import { setupTypingCaret } from '../sm/typingCaret'
import { useTheme } from './ThemeContext'
import { useFeatureFlags } from './FeatureFlagContext'
import LoadingScreen from './components/LoadingScreen'
import TermsAgreementModal from './components/TermsAgreementModal'
import DPDPPage from './pages/DPDPPage'
import PrivacyPage from './pages/PrivacyPage'
import TermsPage from './pages/TermsPage'
import TermsAndConditionsPage from './pages/TermsAndConditionsPage'
import { getDb } from './lib/db'
const TAB_INDEX = {
  links: 0,
  cart: 1,
  reminders: 2,
  timer: 3,
}

const normalizeText = (value) => (value || '').trim().toLowerCase()

const toTimestamp = (value) => {
  if (!value) return 0
  if (typeof value.toMillis === 'function') return value.toMillis()
  if (typeof value === 'number') return value
  const parsed = new Date(value).getTime()
  return Number.isFinite(parsed) ? parsed : 0
}

const sortLinks = (items) => [...items].sort((a, b) => {
  if (a.isFavorite && !b.isFavorite) return -1
  if (!a.isFavorite && b.isFavorite) return 1
  return toTimestamp(a.createdAt) - toTimestamp(b.createdAt)
})

const sortCartItems = (items) => [...items].sort((a, b) => toTimestamp(a.createdAt) - toTimestamp(b.createdAt))
const sortReminders = (items) => [...items].sort((a, b) => toTimestamp(b.createdAt) - toTimestamp(a.createdAt))

const formatTimerMs = (ms) => {
  const totalSeconds = Math.floor(Math.max(0, ms) / 1000)
  const hours = Math.floor(totalSeconds / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  const seconds = totalSeconds % 60
  const hundredths = Math.floor((Math.max(0, ms) % 1000) / 10)
  return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}.${hundredths.toString().padStart(2, '0')}`
}

function App() {
  const { isThemeReady, styleModeChanging, styleMode } = useTheme()
  const { flags, isEnabled } = useFeatureFlags()
  const isNewSchema = flags?.new_db_schema === true

  const [user, setUser] = useState(null)
  const [userProfile, setUserProfile] = useState(() => {
    try {
      const cached = localStorage.getItem('teno_session');
      return cached ? JSON.parse(cached) : null;
    } catch {
      return null;
    }
  })
  const [loadingAuth, setLoadingAuth] = useState(true)
  const [minLoadTimePending, setMinLoadTimePending] = useState(true)
  const [activeTab, setActiveTab] = useState(TAB_INDEX.links)
  const [terminalVisible, setTerminalVisible] = useState(false)
  const [linksFormToken, setLinksFormToken] = useState(0)
  const [cartFormToken, setCartFormToken] = useState(0)
  const [savedLinks, setSavedLinks] = useState([])
  const [cartItems, setCartItems] = useState([])
  const [reminders, setReminders] = useState([])
  const [favoritesRowCount, setFavoritesRowCount] = useState(2)

  const [timerState, setTimerState] = useState('idle')
  const [timerMode, setTimerMode] = useState('stopwatch')
  const [timerStartTime, setTimerStartTime] = useState(null)
  const [timerAccumulatedMs, setTimerAccumulatedMs] = useState(0)
  const [timerTargetDuration, setTimerTargetDuration] = useState(0)
  const [timerInputMinutes, setTimerInputMinutes] = useState(0)
  const [timerDisplayMs, setTimerDisplayMs] = useState(0)

  const dbApi = React.useMemo(() => getDb(user?.uid, isNewSchema), [user?.uid, isNewSchema]);

  useEffect(() => {
    // Ensure loading screen stays for at least 2 seconds
    const timer = setTimeout(() => {
      setMinLoadTimePending(false)
    }, 2000)
    return () => clearTimeout(timer)
  }, [])

  useEffect(() => {
    let unsubProfile = null
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      if (unsubProfile) {
        unsubProfile()
        unsubProfile = null
      }
      setUser(currentUser)
      if (currentUser) {
        // Fetch user profile from Firestore
        unsubProfile = onSnapshot(doc(db, 'users', currentUser.uid), (docSnap) => {
          if (docSnap.exists()) {
            const data = docSnap.data();
            setUserProfile(data);
            localStorage.setItem('teno_session', JSON.stringify(data));
          } else {
            setUserProfile({ agreed_to_terms: false });
          }
        });
        setLoadingAuth(false)
        // Always land on Saved Links tab after login
        setActiveTab(TAB_INDEX.links)
      } else {
        setUserProfile(null);
        localStorage.removeItem('teno_session');
        setLoadingAuth(false)
        setActiveTab(TAB_INDEX.links)
      }
    })

    return () => {
      if (unsubProfile) unsubProfile()
      unsubscribe()
    }
  }, [])

  useEffect(() => setupTypingCaret(), [])

  useEffect(() => {
    if (!dbApi) {
      setFavoritesRowCount(2)
      return undefined
    }

    return dbApi.subscribeUiSettings((snapshot) => {
      const nextValue = Number(snapshot.data()?.favoritesRowCount)
      const clampedValue = Number.isFinite(nextValue) ? Math.max(1, Math.min(3, Math.floor(nextValue))) : 2
      setFavoritesRowCount(clampedValue)
    })
  }, [dbApi])

  useEffect(() => {
    if (!dbApi) {
      setSavedLinks([])
      setCartItems([])
      setReminders([])
      return undefined
    }

    const unsubLinks = isEnabled('links') ? dbApi.subscribeLinks((snapshot) => {
      const data = snapshot.docs.map((item) => ({ id: item.id, ...item.data() }))
      setSavedLinks(sortLinks(data))
    }) : null

    const unsubCart = isEnabled('cart') ? dbApi.subscribeCart((snapshot) => {
      const data = snapshot.docs.map((item) => ({ id: item.id, ...item.data() }))
      setCartItems(sortCartItems(data))
    }) : null

    const unsubReminders = isEnabled('reminders') ? dbApi.subscribeReminders((snapshot) => {
      const data = snapshot.docs.map((item) => ({ id: item.id, ...item.data() }))
      setReminders(sortReminders(data))
    }) : null

    return () => {
      if (unsubLinks) unsubLinks()
      if (unsubCart) unsubCart()
      if (unsubReminders) unsubReminders()
    }
  }, [dbApi, isEnabled])

  useEffect(() => {
    if (!isEnabled('timer')) return

    const updateTimer = () => {
      const now = Date.now()
      let calcAccumulated = timerAccumulatedMs

      if (timerState === 'running' && timerStartTime) {
        calcAccumulated += now - timerStartTime
      }

      if (timerMode === 'countdown') {
        const remaining = timerTargetDuration - calcAccumulated
        if (remaining <= 0 && timerState === 'running') {
          setTimerDisplayMs(0)
          setTimerState('idle')
          setTimerMode('stopwatch')
          setTimerAccumulatedMs(0)
          setTimerStartTime(null)
          setTimerTargetDuration(0)
          return
        }

        setTimerDisplayMs(Math.max(0, remaining))
        return
      }

      setTimerDisplayMs(calcAccumulated)
    }

    updateTimer()
    const intervalId = setInterval(updateTimer, 40)
    return () => clearInterval(intervalId)
  }, [timerState, timerMode, timerStartTime, timerAccumulatedMs, timerTargetDuration, isEnabled])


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
        lastClickedAt: new Date().toISOString(),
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

  const deleteReminderByIndex = async (index) => {
    if (!dbApi) return { ok: false, message: 'no active user.' }

    const reminder = reminders[index]
    if (!reminder) {
      return { ok: false, message: `reminder not found at index ${index}.` }
    }

    await dbApi.deleteReminder(reminder.id)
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

  const startTimerCountdown = (minutes) => {
    const parsedMinutes = Number(minutes)
    if (!Number.isFinite(parsedMinutes) || parsedMinutes <= 0) {
      return { ok: false, message: 'invalid timer value.' }
    }

    const now = Date.now()
    const targetDuration = parsedMinutes * 60 * 1000
    setTimerMode('countdown')
    setTimerState('running')
    setTimerStartTime(now)
    setTimerAccumulatedMs(0)
    setTimerTargetDuration(targetDuration)
    setTimerInputMinutes(0)
    setTimerDisplayMs(targetDuration)

    return { ok: true, message: `timer started for ${parsedMinutes} minute${parsedMinutes === 1 ? '' : 's'}.` }
  }

  const stopTimer = () => {
    setTimerState('idle')
    setTimerMode('stopwatch')
    setTimerAccumulatedMs(0)
    setTimerStartTime(null)
    setTimerTargetDuration(0)
    setTimerInputMinutes(0)
    setTimerDisplayMs(0)
    return { ok: true, message: 'timer stopped.' }
  }

  const handleTimerStart = () => {
    const now = Date.now()

    if (timerState === 'idle') {
      const minutes = Number(timerInputMinutes)
      if (minutes > 0) {
        setTimerMode('countdown')
        setTimerTargetDuration(minutes * 60 * 1000)
      } else {
        setTimerMode('stopwatch')
        setTimerTargetDuration(0)
      }

      setTimerAccumulatedMs(0)
      setTimerInputMinutes(0)
    }

    setTimerState('running')
    setTimerStartTime(now)
  }

  const handleTimerPause = () => {
    if (timerState !== 'running' || !timerStartTime) return

    const now = Date.now()
    const elapsed = now - timerStartTime
    setTimerAccumulatedMs((value) => value + elapsed)
    setTimerState('paused')
    setTimerStartTime(null)
  }

  const handleTimerStop = () => {
    stopTimer()
  }

  const getTimerStatus = () => {
    if (timerState === 'idle') {
      return 'timer inactive.'
    }

    return `${timerMode} ${timerState}: ${formatTimerMs(timerDisplayMs)}`
  }

  // We no longer return a simple loading div, we rely on our global LoadingScreen
  // which stays mounted until the theme is ready and the minimum load time passes.
  const isReadyToRender = isThemeReady && !loadingAuth && !minLoadTimePending && !styleModeChanging

  const excludedPaths = ['/login', '/terms', '/terms-and-conditions', '/privacy', '/dpdp'];
  const showTermsModal = user && userProfile && !userProfile.agreed_to_terms && !excludedPaths.includes(window.location.pathname);

  return (
    <>
      {!isReadyToRender && <LoadingScreen styleMode={styleMode} />}
      {showTermsModal && <TermsAgreementModal user={user} onClose={() => {}} />}
      <div className={`app-content ${isReadyToRender ? 'fade-in' : 'hidden'}`}>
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
                    deleteReminderByIndex={deleteReminderByIndex}
                    deleteAllReminders={deleteAllReminders}
                    recordLinkOpen={recordLinkOpen}
                    dbApi={dbApi}
                    timerApi={{
                      timerState,
                      timerMode,
                      timerDisplayMs,
                      timerInputMinutes,
                      setTimerInputMinutes,
                      handleTimerStart,
                      handleTimerPause,
                      handleTimerStop,
                      startTimerCountdown,
                      stopTimer,
                      getTimerStatus,
                      formatTimerMs,
                    }}
                  />
                ) : (
                  <Navigate to="/login" replace />
                )
              }
            />
            <Route
              path="/settings"
              element={
                user && isEnabled('settings') ? (
                  <SettingsPage
                    user={user}
                    savedLinks={savedLinks}
                    cartItems={cartItems}
                    reminders={reminders}
                    dbApi={dbApi}
                    onLogout={handleLogout}
                  />
                ) : (
                  <Navigate to={user ? '/app' : '/login'} replace />
                )
              }
            />
            <Route path="/join/:token" element={<JoinSharedLabelPage />} />
            <Route path="/dpdp" element={user ? <DPDPPage currentUser={user} onSignOut={handleLogout} /> : <Navigate to="/login" replace />} />
            <Route path="/privacy" element={<PrivacyPage currentUser={user} onSignOut={handleLogout} />} />
            <Route path="/terms" element={<TermsPage currentUser={user} onSignOut={handleLogout} />} />
            <Route path="/terms-and-conditions" element={<TermsAndConditionsPage currentUser={user} onSignOut={handleLogout} />} />
            <Route path="*" element={<Navigate to={user ? '/app' : '/login'} replace />} />
          </Routes>
        </BrowserRouter>
      </div>
    </>
  )
}

export default App
