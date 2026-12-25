# API endpoints

The serverless functions live in `teno-web/api/`. Each one is listed below with its method, auth, request fields, success body and every error the handler can return. The error texts are copied from the source.

## Shared behaviour

- `requestId`: every JSON error body of the three POST endpoints below carries a `requestId` field. Its value is the `x-vercel-id` request header when it is present, and a random UUID when it is not. Success bodies carry no `requestId`. The health endpoint's error body carries none either.
- Log line: a failed call that reaches the catch block writes one JSON line with `console.error`. Its fields are `level` (`"error"`), `event` (`joinLabel.failed`, `removeMember.failed` or `delete-account.failed`), `requestId`, `uid` (omitted when the uid is not known yet) and `message` (the error message). The line never holds a token or the request body.
- Body `idToken`: the first two POST endpoints below still accept `idToken` in the JSON body, for tabs opened before the header change. The body is read only when the `Authorization` header does not start with `Bearer `. A header that is `Bearer ` with nothing after it gives no token and the body is not read. The third POST endpoint reads the header only.

## POST /api/joinLabel

- Method: `POST`. Any other method returns `405`.
- Auth: `Authorization: Bearer <Firebase ID token>`, or the body `idToken` as described above. The token is verified with the Admin SDK.
- Request fields:
  - `inviteToken` (body, string): required, at least 1 character after trimming, at most 128 characters.
  - `idToken` (header or body, string): required, at least 1 character after trimming, at most 4096 characters.
- Behaviour: looks up the token in `label_invites` first, then on the label document (`inviteToken`), then adds the caller to the label's `memberUids` and `members`, and to `memberUids` on every `links`, `cart_items`, `reminders` and `prompts` item with that `labelId`. The label update is committed last, in batches of 450 writes.
- Rate limit: after 10 failed invite lookups in 15 minutes, the caller gets `429`. A failed lookup is a `404` response.
- Success `200`:
  - Already a member: `{ success: true, status: 'already_member', message: 'Already a member', labelId, labelName, type }`.
  - Joined: `{ success: true, status: 'joined', message: 'Successfully joined label', labelId, labelName, type }`. `type` is the label's `type`, or `links` when the label has none.
- Errors:
  - `405` `Method Not Allowed`.
  - `400` `Invalid request`: `inviteToken` or `idToken` fails its check.
  - `500` `Server misconfigured`: the Admin SDK could not start.
  - `500` `Internal Server Error`: any other failure. This includes an ID token that fails verification, which returns `500` and not `401`.
  - `429` `Too many attempts`, with the header `Retry-After: 900`.
  - `404` `Invalid or expired invite link`.
  - `403` `Sharing is off for now`: the `shared` feature flag is off. The check runs before the invite lookup.
  - `403` `Sharing has been disabled for this label`: the label has `isShared` set to `false`. The check runs after the already-a-member check.

## POST /api/removeMember

- Method: `POST`. Any other method returns `405`.
- Auth: `Authorization: Bearer <Firebase ID token>`, or the body `idToken` as described above. The token is verified with the Admin SDK.
- Request fields:
  - `labelId` (body, string): required, a document id. It is 1 to 1500 characters, has no `/`, and is not `.` or `..`.
  - `targetUid` (body, string): required, a document id with the same rules as `labelId`.
  - `idToken` (header or body, string): required, at least 1 character after trimming, at most 4096 characters.
- Behaviour: removes `targetUid` from `memberUids` on every `links`, `cart_items`, `reminders` and `prompts` item with that `labelId`, and from the label's `memberUids`. It also deletes `members[targetUid]`. The label update is committed last, in batches of 450 writes.
- Who may call it: the label owner may remove any member except the owner. A member may remove only themself.
- Success `200`: `{ success: true, status, labelId }`. `status` is `left` when the caller removed themself, and `removed` otherwise.
- Errors:
  - `405` `Method Not Allowed`.
  - `400` `Invalid request`: a field fails its check.
  - `500` `Server misconfigured`: the Admin SDK could not start.
  - `401` `Invalid auth token`: the ID token fails verification.
  - `404` `Label not found`.
  - `400` `The owner cannot be removed`: `targetUid` is the label's `ownerId`.
  - `403` `Not allowed`: the caller is neither the owner nor `targetUid`.
  - `404` `Not a member of this label`: `targetUid` is in neither `memberUids` nor `members`.
  - `500` `Internal Server Error`: any other failure.

## POST /api/delete-account

- Method: `POST`. Any other method returns `405`.
- Auth: `Authorization: Bearer <Firebase ID token>`. The header is required. The body `idToken` is not read. The token is verified with revocation checking.
- Request fields: none. The request body is not read.
- Recent sign-in: the token's `auth_time` must be within the last 300 seconds. Otherwise the call returns `401` `recent-login-required`.
- Behaviour: deletes the caller's data with `deleteUserData`, then deletes the Auth user. A failure in either step returns `500`.
- Success `200`: `{ success: true }`.
- Errors:
  - `405` `Method Not Allowed`.
  - `401` `Unauthorized: Missing or invalid token`: the header is missing or does not start with `Bearer `.
  - `500` `Server misconfigured`: the Admin SDK could not start.
  - `401` `Unauthorized: Invalid token`: the ID token fails verification.
  - `401` `recent-login-required`: `auth_time` is missing or more than 300 seconds old.
  - `500` `Internal Server Error`: the data deletion or the Auth deletion failed.

## GET /api/health

- Method: `GET`. Any other method returns `405`.
- Auth: none.
- Request fields: none.
- Behaviour: touches no Firebase service.
- Success `200`: `{ status: 'ok' }`.
- Errors:
  - `405` `Method Not Allowed`. This body has no `requestId`.
