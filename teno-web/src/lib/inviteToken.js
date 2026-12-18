/**
 * inviteToken.js
 *
 * Generates label invite tokens with 128 bits of randomness.
 * The token is the base64url encoding of 16 random bytes (22 characters, no padding).
 */

export const MIN_INVITE_TOKEN_LENGTH = 22;

export function generateInviteToken() {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  const base64 = btoa(String.fromCharCode(...bytes));
  return base64
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}
