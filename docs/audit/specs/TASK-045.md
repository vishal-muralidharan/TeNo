# TASK-045: Validate request bodies in joinLabel and removeMember and stop trusting client name and email

Format rules: every path and every command is 1 bullet with 1 backticked item. Keep the section names. The check script reads only this format.

Generated from the audit task API-001 in `docs/audit/AUDIT_TASKS.md`. Batch 9. Start it with `/handoff Implement docs/audit/specs/TASK-045.md`. `/handoff` cuts the branch, commits the failing tests listed here, and writes the real spec in `.agents/handoff/`.

## Target repo

- `/Users/VM/Projects - Curr/TeNo`

## Branch

- Name: `fix/api-input-validation`
- Base: `master`

## Context

Audit task API-001 (P2, API and Contracts). joinLabel destructures req.body with no fallback, so a request with no body throws outside the try block.
Why it matters: Bad input produces 500s instead of 400s and noisy errors.
Full evidence and acceptance criteria: docs/audit/AUDIT_TASKS.md, section API-001.

## Files you may touch

- `teno-web/api/_lib/validate.js`
- `teno-web/api/joinLabel.js`
- `teno-web/api/removeMember.js`
- `teno-web/src/pages/JoinSharedLabelPage.jsx`

## Steps

1. Create teno-web/api/_lib/validate.js exporting isNonEmptyString(value, max = 512) (string, trimmed length 1..max) and isDocId(value) (non-empty string up to 1500 chars with no "/" and not "." or "..").
2. In joinLabel.js read const { inviteToken, idToken } = req.body || {}; return 400 { error: "Invalid request" } unless isNonEmptyString(inviteToken, 128) and isNonEmptyString(idToken, 4096).
3. In joinLabel.js remove reqName and reqEmail. After verifyIdToken, read name and email with decodedToken.name, decodedToken.email, falling back to (await getAuth().getUser(uid)).displayName and .email, then "Unknown User" and "".
4. In removeMember.js return 400 { error: "Invalid request" } unless isDocId(labelId), isDocId(targetUid) and isNonEmptyString(idToken, 4096).
5. In JoinSharedLabelPage.jsx remove name and email from the request body.
6. Run the acceptance checks.
7. Commit to the task branch with the message "fix(web): validate request bodies in the label endpoints".

## Tests already written

Written first and committed on the branch. Do not edit them.

- `teno-web/tests/api/validation.test.js`

## Acceptance checks

Each command runs in the target repo. Exit 0 means pass.

- `cd teno-web && npm run lint`
- `cd teno-web && npm run test`
- `cd teno-web && npm run build`

## Test cases

Test cases for `teno-web/tests/api/validation.test.js`:
  - joinLabel with no body returns 400
  - joinLabel with an object inviteToken returns 400
  - removeMember with labelId a/b returns 400
  - joinLabel stores the name from the verified token, not from the body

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

Write `.agents/handoff/TASK-045.report.md` with these fields:

- Files changed: every path, 1 per line.
- Check results: each acceptance command and its exit code.
- Anything unclear: doubts, guesses, steps that did not match the code. Write "none" if there are none.
