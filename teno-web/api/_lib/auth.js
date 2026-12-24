/**
 * Reads the Firebase ID token. The Authorization header comes first.
 * The body idToken is still accepted, for tabs opened before the header change.
 * Returns null when there is no token.
 */
export function getBearerToken(req) {
  const header = req.headers?.authorization;
  if (header?.startsWith('Bearer ')) {
    return header.slice('Bearer '.length) || null;
  }
  return req.body?.idToken || null;
}
