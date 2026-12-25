import React, { useEffect, useState } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { onAuthStateChanged, signOut } from 'firebase/auth'
import { collection, query, doc, onSnapshot, addDoc, deleteDoc, setDoc, updateDoc, increment, serverTimestamp } from 'firebase/firestore'
import { auth, db } from './firebase'
import LoginPage from './pages/LoginPage'
import DashboardPage from './pages/DashboardPage'
import SettingsPage from './pages/SettingsPage'
import JoinSharedLabelPage from './pages/JoinSharedLabelPage'
import SharingOffPage from './pages/SharingOffPage'
import { setupTypingCaret } from '../sm/typingCaret'
import { useTheme } from './ThemeContext'
import { useFeatureFlags } from './FeatureFlagContext'
import LoadingScreen from './components/LoadingScreen'
import TermsAgreementModal from './components/TermsAgreementModal'
import AlertBanner from './components/AlertBanner'
import { getUiConfig } from './utils/uiConfig'
import DPDPPage from './pages/DPDPPage'
import PrivacyPage from './pages/PrivacyPage'
import TermsPage from './pages/TermsPage'
import TermsAndConditionsPage from './pages/TermsAndConditionsPage'
import { hasCurrentTerms } from './lib/legal'
import { getDb, getPromptCurrentContent } from './lib/db'
import { normalizeText, toTimestamp, sortLinks, sortCartItems, formatClock } from './lib/appHelpers'
import { isOwnItem, isSharedItem } from './lib/itemLabels'
import { itemsToBuy } from './lib/cart'
import { useTimer } from './lib/useTimer'
import { useReminderAlerts } from './lib/useReminderAlerts'
import { activeReminders, inTabOrder } from './lib/reminders'
import { canRestore, deleteWithUndo } from './lib/undo'
import UndoMessage from './components/UndoMessage'
import { MIN_LOAD_MS } from './lib/timing'
const TAB_INDEX = {
  links: 0,
  cart: 1,
  reminders: 2,
  timer: 3,
}

function App() {
  const { isThemeReady, styleModeChanging, styleMode } = useTheme()
  const { flags, isEnabled } = useFeatureFlags()
  const isNewSchema = flags?.new_db_schema === true
  const ui = getUiConfig(styleMode)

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
  const [prompts, setPrompts] = useState([]) // `content` is the text of the current version
  const [favoritesRowCount, setFavoritesRowCount] = useState(2)

  const dbApi = React.useMemo(() => getDb(user?.uid, isNewSchema), [user?.uid, isNewSchema]);

  useEffect(() => {
    // Ensure loading screen stays for at least MIN_LOAD_MS
    const timer = setTimeout(() => {
      setMinLoadTimePending(false)
    }, MIN_LOAD_MS)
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

  const timerTabIndex = ['links', 'cart', 'reminders', 'prompts', 'timer'].filter((id) => isEnabled(id)).indexOf('timer')
  const needsFastTick = terminalVisible || activeTab === timerTabIndex

  const { timerApi, finished, dismissFinished } = useTimer({
    uid: user?.uid,
    enabled: isEnabled('timer'),
    fastTick: needsFastTick,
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

  // We no longer return a simple loading div, we rely on our global LoadingScreen
  // which stays mounted until the theme is ready and the minimum load time passes.
  const isReadyToRender = isThemeReady && !loadingAuth && !minLoadTimePending && !styleModeChanging

  const excludedPaths = ['/login', '/terms', '/terms-and-conditions', '/privacy', '/dpdp'];
  const showTermsModal = user && userProfile && !hasCurrentTerms(userProfile) && !excludedPaths.includes(window.location.pathname);

  return (
    <>
      {!isReadyToRender && <LoadingScreen styleMode={styleMode} />}
      {showTermsModal && <TermsAgreementModal user={user} profileName={userProfile.name} onClose={() => {}} />}
      <AlertBanner alerts={alerts} styleMode={styleMode} />
      <UndoMessage uid={user?.uid} styleMode={styleMode} />
      <div className={`app-content ${isReadyToRender ? 'fade-in' : 'hidden'}`}>
        {/* Routes redirect on `user`, so they wait until sign-in is known */}
        {!loadingAuth && (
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
              <Route path="/join/:token" element={isEnabled('shared') ? <JoinSharedLabelPage /> : <SharingOffPage />} />
              <Route path="/dpdp" element={user ? <DPDPPage currentUser={user} onSignOut={handleLogout} /> : <Navigate to="/login" replace />} />
              <Route path="/privacy" element={<PrivacyPage currentUser={user} onSignOut={handleLogout} />} />
              <Route path="/terms" element={<TermsPage currentUser={user} onSignOut={handleLogout} />} />
              <Route path="/terms-and-conditions" element={<TermsAndConditionsPage currentUser={user} onSignOut={handleLogout} />} />
              <Route path="*" element={<Navigate to={user ? '/app' : '/login'} replace />} />
            </Routes>
          </BrowserRouter>
        )}
      </div>
    </>
  )
}

export default App
