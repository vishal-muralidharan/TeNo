# TASK-010: Replace 32-bit and 48-bit invite tokens with 128-bit tokens and rotate them when sharing is switched off

Format rules: every path and every command is 1 bullet with 1 backticked item. Keep the section names. The check script reads only this format.

Generated from the audit task SEC-005 in `docs/audit/AUDIT_TASKS.md`. Batch 2. Start it with `/handoff Implement docs/audit/specs/TASK-010.md`. `/handoff` cuts the branch, commits the failing tests listed here, and writes the real spec in `.agents/handoff/`.

## Target repo

- `/Users/VM/Projects - Curr/TeNo`

## Branch

- Name: `fix/invite-token-entropy`
- Base: `master`

## Context

Audit task SEC-005 (P1, Security). Invite tokens are the first UUID segment (8 hex characters, 32 bits) in two places and 12 hex characters (48 bits) in ShareModal.
Why it matters: Guessing a 32-bit token is feasible with a modest request rate from any signed-up account.
Full evidence and acceptance criteria: docs/audit/AUDIT_TASKS.md, section SEC-005.

## Files you may touch

- `teno-web/src/lib/inviteToken.js`
- `teno-web/src/components/ShareModal.jsx`

## Steps

1. Create teno-web/src/lib/inviteToken.js exporting generateInviteToken(). It fills a Uint8Array(16) with crypto.getRandomValues, converts to base64 with btoa(String.fromCharCode(...bytes)), replaces + with -, / with _, strips = padding, and returns the 22 character string. Also export MIN_INVITE_TOKEN_LENGTH = 22.
2. In ShareModal.jsx import both exports. In handleToggleSharing, when enabling, use the existing token only if it is a string of at least MIN_INVITE_TOKEN_LENGTH; otherwise call generateInviteToken().
3. In handleToggleSharing when disabling, write { isShared: false, inviteToken: null } and call setInviteToken(null).
4. Run the acceptance checks.
5. Commit to the task branch with the message "fix(web): issue 128-bit invite tokens and rotate on disable".

## Tests already written

Written first and committed on the branch. Do not edit them.

- `teno-web/tests/lib/inviteToken.test.js`
- `teno-web/tests/components/ShareModal.token.test.jsx`

## Acceptance checks

Each command runs in the target repo. Exit 0 means pass.

- `cd teno-web && npm run lint`
- `cd teno-web && npm run test`
- `cd teno-web && npm run build`

## Test cases

Test cases for `teno-web/tests/lib/inviteToken.test.js`:
  - returns a 22 character base64url string
  - 10000 tokens are all distinct
Test cases for `teno-web/tests/components/ShareModal.token.test.jsx`:
  - enabling sharing with a 12 character token stores a new 22 character token
  - disabling sharing writes inviteToken null

## Stop conditions

Stop at once, set Status to blocked, and write the report if any of these happens:

- A step needs a file that is not in the allowlist.
- A test already written cannot pass without editing it.
- A check fails after 1 fix attempt.
- A step is unclear or the code does not match the spec.

## Do not

- Do not redesign, refactor, rename or improve anything beyond the steps.
- Do not edit the tests, the spec, or any file outside the allowlist.
- Do not push, open a pull request, or merge.
- Do not read, print or commit a `.env` file, a key or a token.

## Report

Write `.agents/handoff/TASK-010.report.md` with these fields:

- Files changed: every path, 1 per line.
- Check results: each acceptance command and its exit code.
- Anything unclear: doubts, guesses, steps that did not match the code. Write "none" if there are none.
