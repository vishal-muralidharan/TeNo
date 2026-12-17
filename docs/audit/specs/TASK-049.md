# TASK-049: Limit failed invite-token attempts per user on /api/joinLabel

Format rules: every path and every command is 1 bullet with 1 backticked item. Keep the section names. The check script reads only this format.

Generated from the audit task SEC-011 in `docs/audit/AUDIT_TASKS.md`. Batch 10. Start it with `/handoff Implement docs/audit/specs/TASK-049.md`. `/handoff` cuts the branch, commits the failing tests listed here, and writes the real spec in `.agents/handoff/`.

## Target repo

- `/Users/VM/Projects - Curr/TeNo`

## Branch

- Name: `feat/join-label-rate-limit`
- Base: `master`

## Context

Audit task SEC-011 (P2, Security). No endpoint limits requests.
Why it matters: Token guessing (see SEC-005) and cost abuse (each call runs a Firestore query) are unbounded.
Full evidence and acceptance criteria: docs/audit/AUDIT_TASKS.md, section SEC-011.

## Files you may touch

- `teno-web/api/_lib/rateLimit.js`
- `teno-web/api/joinLabel.js`

## Steps

1. Create teno-web/api/_lib/rateLimit.js exporting async recordFailure(db, uid, { limit, windowMs }) and async isLimited(db, uid, { limit, windowMs }). Both use the document rate_limits/{uid} with fields count and windowStart (Firestore Timestamp) in a transaction. A window older than windowMs resets count to 0.
2. In joinLabel.js after the token is verified, call isLimited(db, uid, {limit: 10, windowMs: 900000}); when true respond 429 {error: "Too many attempts"} with header Retry-After: 900.
3. In the snapshot.empty branch call recordFailure before returning 404.
4. Run the acceptance checks.
5. Commit to the task branch with the message "feat(web): rate limit failed invite lookups".

## Tests already written

Written first and committed on the branch. Do not edit them.

- `teno-web/tests/api/joinLabel.ratelimit.test.js`

## Acceptance checks

Each command runs in the target repo. Exit 0 means pass.

- `cd teno-web && npm run lint`
- `cd teno-web && npm run test`
- `cd teno-web && npm run build`

## Test cases

Test cases for `teno-web/tests/api/joinLabel.ratelimit.test.js`:
  - 10 failures then the 11th call returns 429 with Retry-After
  - a stale window resets the counter
  - a successful join does not increment the counter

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

Write `.agents/handoff/TASK-049.report.md` with these fields:

- Files changed: every path, 1 per line.
- Check results: each acceptance command and its exit code.
- Anything unclear: doubts, guesses, steps that did not match the code. Write "none" if there are none.
