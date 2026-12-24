/**
 * Input checks for the serverless functions. Each returns true or false and never throws.
 */

/**
 * True for a string whose trimmed length is at least 1 and whose length is at most max.
 */
export function isNonEmptyString(value, max = 512) {
  return typeof value === 'string' && value.trim().length >= 1 && value.length <= max;
}

/**
 * True for a Firestore document id: a non-empty string of at most 1500 characters,
 * with no "/" and not "." or "..".
 */
export function isDocId(value) {
  return (
    typeof value === 'string' &&
    value.length >= 1 &&
    value.length <= 1500 &&
    !value.includes('/') &&
    value !== '.' &&
    value !== '..'
  );
}
