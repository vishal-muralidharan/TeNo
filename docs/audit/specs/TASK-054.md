# TASK-054: Add a health endpoint and structured JSON logs with a request id to the API

Format rules: every path and every command is 1 bullet with 1 backticked item. Keep the section names. The check script reads only this format.

Generated from the audit task OBS-001 in `docs/audit/AUDIT_TASKS.md`. Batch 11. Start it with `/handoff Implement docs/audit/specs/TASK-054.md`. `/handoff` cuts the branch, commits the failing tests listed here, and writes the real spec in `.agents/handoff/`.

## Target repo

- `/Users/VM/Projects - Curr/TeNo`

## Branch

- Name: `feat/api-health-and-logs`
- Base: `master`

## Context

Audit task OBS-001 (P2, Observability). API errors are free-text console.error lines with no request id, no uid and no endpoint name.
Why it matters: A user report ("my account deletion failed") cannot be traced to a log line, and an outage is noticed only when someone complains.
Full evidence and acceptance criteria: docs/audit/AUDIT_TASKS.md, section OBS-001.

## Files you may touch

- `teno-web/api/health.js`
- `teno-web/api/_lib/log.js`
- `teno-web/api/joinLabel.js`
- `teno-web/api/removeMember.js`
- `teno-web/api/delete-account.js`

## Steps

1. Create teno-web/api/health.js exporting a handler that answers GET with 200 { status: "ok" } and any other method with 405.
2. Create teno-web/api/_lib/log.js exporting getRequestId(req) (req.headers["x-vercel-id"] or crypto.randomUUID()) and logEvent(level, event, fields) that console.error or console.log the JSON string of { level, event, ...fields }. Never log tokens or request bodies.
3. In the three handlers replace every console.error call with logEvent("error", "<handler>.failed", { requestId, uid, message: error.message }) and add requestId to 4xx and 5xx JSON bodies.
4. Run the acceptance checks.
5. Commit to the task branch with the message "feat(web): add a health endpoint and structured API logs".

## Tests already written

Written first and committed on the branch. Do not edit them.

- `teno-web/tests/api/health.test.js`
- `teno-web/tests/api/logging.test.js`

## Acceptance checks

Each command runs in the target repo. Exit 0 means pass.

- `cd teno-web && npm run lint`
- `cd teno-web && npm run test`
- `cd teno-web && npm run build`

## Test cases

Test cases for `teno-web/tests/api/health.test.js`:
  - GET returns 200 with status ok
  - POST returns 405
Test cases for `teno-web/tests/api/logging.test.js`:
  - a failing joinLabel call logs one JSON line with requestId and no token
  - the 500 body contains requestId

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

Write `.agents/handoff/TASK-054.report.md` with these fields:

- Files changed: every path, 1 per line.
- Check results: each acceptance command and its exit code.
- Anything unclear: doubts, guesses, steps that did not match the code. Write "none" if there are none.
