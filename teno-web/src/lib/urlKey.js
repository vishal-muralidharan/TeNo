/**
 * The same text for addresses that open the same page: http or https, with or without "www." or a slash at the end.
 * Null when the text is not a web address.
 */
export function urlKey(value) {
  const text = (value || '').trim()
  if (!text) return null
  try {
    const url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`)
    return url.host.replace(/^www\./, '') + url.pathname.replace(/\/+$/, '') + url.search + url.hash
  } catch {
    return null
  }
}

/** The first saved link with this address, or undefined. */
export function findDuplicate(links, url) {
  const key = urlKey(url)
  return key ? links.find((link) => urlKey(link.url) === key) : undefined
}
