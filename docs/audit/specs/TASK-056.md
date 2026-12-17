# TASK-056: Write every timestamp as a Firestore Timestamp

Format rules: every path and every command is 1 bullet with 1 backticked item. Keep the section names. The check script reads only this format.

Generated from the audit task INC-003 in `docs/audit/AUDIT_TASKS.md`. Batch 11. Start it with `/handoff Implement docs/audit/specs/TASK-056.md`. `/handoff` cuts the branch, commits the failing tests listed here, and writes the real spec in `.agents/handoff/`.

## Target repo

- `/Users/VM/Projects - Curr/TeNo`

## Branch

- Name: `fix/server-timestamps`
- Base: `master`

## Context

Audit task INC-003 (P3, Data and Privacy). createdAt on items is serverTimestamp, but lastClickedAt, favoritedAt, updatedAt on users and createdAt on users use client ISO strings.
Why it matters: Client clocks decide order and times, date queries and rules cannot compare them, and the formats differ across documents.
Full evidence and acceptance criteria: docs/audit/AUDIT_TASKS.md, section INC-003.

## Files you may touch

- `teno-web/src/App.jsx`
- `teno-web/src/api/user.js`
- `teno-web/src/pages/LoginPage.jsx`
- `teno-web/src/components/LinkStorer.jsx`
- `teno-web/src/components/TermsAgreementModal.jsx`

## Steps

1. In each file import serverTimestamp from firebase/firestore (if not already) and replace the new Date().toISOString() value in the Firestore write payloads named in the evidence (lastClickedAt, updatedAt, createdAt, favoritedAt) with serverTimestamp().
2. Leave the display and sort code unchanged.
3. Run the acceptance checks.
4. Commit to the task branch with the message "fix(web): write server timestamps".

## Tests already written

None. The acceptance checks are the gate.

## Acceptance checks

Each command runs in the target repo. Exit 0 means pass.

- `cd teno-web && npm run lint`
- `cd teno-web && npm run test`
- `cd teno-web && npm run build`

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

Write `.agents/handoff/TASK-056.report.md` with these fields:

- Files changed: every path, 1 per line.
- Check results: each acceptance command and its exit code.
- Anything unclear: doubts, guesses, steps that did not match the code. Write "none" if there are none.
