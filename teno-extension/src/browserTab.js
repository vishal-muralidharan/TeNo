// What the popup needs from Chrome. On a normal web page `chrome.tabs` does not exist.

export const isPopup = () => window.location.protocol === 'chrome-extension:'

export const canReadTab = () => typeof chrome !== 'undefined' && Boolean(chrome.tabs?.query)

/** The form fields for a page, or null when it has no web address (settings, new tab, files). */
export function pageFields({ url, title } = {}) {
  if (!/^https?:\/\//i.test(url || '')) return null
  return { url, nickname: (title || '').trim().slice(0, 200) }
}

/** The page the user is looking at. The address is only readable because the user opened the popup (activeTab). */
export async function currentTabFields() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
  return pageFields(tab)
}
