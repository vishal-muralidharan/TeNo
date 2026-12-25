// Runs outside the popup. It notes the page to save, then opens the popup, where the link form picks it up
// (`pendingWebsiteAdd` in src/components/LinkStorer.jsx). Chrome gives access to the tab's address only after
// the user clicks the menu item or presses the shortcut (activeTab).
const MENU_ID = 'save-to-teno'

async function savePage({ url, title }) {
  await chrome.storage.local.set({ pendingWebsiteAdd: { url: url || '', title: title || '' } })
  try {
    await chrome.action.openPopup()
  } catch {
    // Chrome refuses in some windows. The mark says something waits until the popup is opened by hand.
    await chrome.action.setBadgeText({ text: '+' })
  }
}

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({ id: MENU_ID, title: 'Save to TeNo', contexts: ['page', 'link'] })
})

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId !== MENU_ID) return undefined
  // A link has no title of its own, so the user names it
  return info.linkUrl ? savePage({ url: info.linkUrl }) : savePage({ url: info.pageUrl, title: tab?.title })
})

chrome.commands.onCommand.addListener((command, tab) => (command === 'save-tab' && tab ? savePage(tab) : undefined))
