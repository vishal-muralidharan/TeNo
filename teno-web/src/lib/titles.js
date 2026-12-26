/** Longest title or nickname that can be typed: prompts, links and cart items. Saved longer ones stay as they are. */
export const TITLE_MAX = 20

/** Shortens a filled-in title, for example a page title. A field's maxLength limits typing only. */
export const clipTitle = (title) => String(title || '').slice(0, TITLE_MAX).replace(/[\uD800-\uDBFF]$/, '').trim()
