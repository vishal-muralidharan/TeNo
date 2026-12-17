# TASK-063: Send the ID token in the Authorization header on every API call

Format rules: every path and every command is 1 bullet with 1 backticked item. Keep the section names. The check script reads only this format.

Generated from the audit task API-002 in `docs/audit/AUDIT_TASKS.md`. Batch 12. Start it with `/handoff Implement docs/audit/specs/TASK-063.md`. `/handoff` cuts the branch, commits the failing tests listed here, and writes the real spec in `.agents/handoff/`.

## Target repo

- `/Users/VM/Projects - Curr/TeNo`

## Branch

- Name: `refactor/api-bearer-auth`
- Base: `master`

## Context

Audit task API-002 (P3, API and Contracts). delete-account reads the token from the Authorization header; joinLabel and removeMember read idToken from the JSON body.
Why it matters: Harder to add shared middleware and easy to leak tokens in logs.
Full evidence and acceptance criteria: docs/audit/AUDIT_TASKS.md, section API-002.

## Files you may touch

- `teno-web/api/_lib/auth.js`
- `teno-web/api/joinLabel.js`
- `teno-web/api/removeMember.js`
- `teno-web/src/api/labels.js`
- `teno-web/src/pages/JoinSharedLabelPage.jsx`

## Steps

1. Create teno-web/api/_lib/auth.js exporting getBearerToken(req): the part after "Bearer " of req.headers.authorization when present, else req.body && req.body.idToken, else null.
2. In joinLabel.js and removeMember.js obtain idToken with getBearerToken(req) and keep the existing 400 or 401 responses when it is missing.
3. In teno-web/src/api/labels.js send the Authorization header instead of idToken in the body.
4. Run the acceptance checks.
5. Commit to the task branch with the message "refactor(web): accept the bearer token header in all endpoints".

## Tests already written

Written first and committed on the branch. Do not edit them.

- `teno-web/tests/api/auth-header.test.js`

## Acceptance checks

Each command runs in the target repo. Exit 0 means pass.

- `cd teno-web && npm run lint`
- `cd teno-web && npm run test`
- `cd teno-web && npm run build`

## Test cases

Test cases for `teno-web/tests/api/auth-header.test.js`:
  - joinLabel accepts the Authorization header
  - removeMember accepts the Authorization header
  - a body idToken still works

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

Write `.agents/handoff/TASK-063.report.md` with these fields:

- Files changed: every path, 1 per line.
- Check results: each acceptance command and its exit code.
- Anything unclear: doubts, guesses, steps that did not match the code. Write "none" if there are none.
