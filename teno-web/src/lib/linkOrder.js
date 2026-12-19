// Ordering helpers for links. Manual order lives in `sortKey`; `createdAt` is
// only the creation date and is used as the fallback for links without a sortKey.

/**
 * Normalise a date-like value to milliseconds.
 * Handles a Firestore Timestamp, a {seconds} object, an ISO string or a number.
 * Returns 0 for empty or unparseable values.
 */
export function toMs(value) {
  if (!value) return 0;
  if (typeof value.toMillis === 'function') return value.toMillis();
  if (typeof value.seconds === 'number') return value.seconds * 1000;
  if (typeof value === 'string') return new Date(value).getTime() || 0;
  if (typeof value === 'number') return value;
  return 0;
}

/**
 * Sort key of a link: its finite numeric sortKey when set (0 included),
 * otherwise its createdAt in milliseconds, otherwise 0.
 */
export function getSortKey(link) {
  if (Number.isFinite(link.sortKey)) return link.sortKey;
  return toMs(link.createdAt);
}
