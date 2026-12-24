import { randomUUID } from 'node:crypto';

/**
 * The request id links a user's error response to its log line. Vercel sets x-vercel-id on
 * every request. Some callers pass no headers, so a random id is made instead.
 */
export function getRequestId(req) {
  return req.headers?.['x-vercel-id'] || randomUUID();
}

/**
 * Writes 1 JSON line per event. Pass only ids and short messages in fields.
 * Never pass a token or a request body.
 */
export function logEvent(level, event, fields) {
  const line = JSON.stringify({ level, event, ...fields });
  if (level === 'error') {
    console.error(line);
  } else {
    console.warn(line);
  }
}
