# TASK-067: Document the three API endpoints and the health endpoint in docs/api.md

Format rules: every path and every command is 1 bullet with 1 backticked item. Keep the section names. The check script reads only this format.

Generated from the audit task DOC-003 in `docs/audit/AUDIT_TASKS.md`. Batch 13. Start it with `/handoff Implement docs/audit/specs/TASK-067.md`. `/handoff` cuts the branch, commits the failing tests listed here, and writes the real spec in `.agents/handoff/`.

## Target repo

- `/Users/VM/Projects - Curr/TeNo`

## Branch

- Name: `docs/api-endpoints`
- Base: `master`

## Context

Audit task DOC-003 (P3, Documentation). The request and response contract of each serverless function exists only in its source.
Why it matters: New contributors and the extension author must read the handlers to learn the inputs and errors.
Full evidence and acceptance criteria: docs/audit/AUDIT_TASKS.md, section DOC-003.

## Files you may touch

- `docs/api.md`

## Steps

1. Read teno-web/api/joinLabel.js, removeMember.js, delete-account.js and health.js (health.js exists after OBS-001).
2. Create docs/api.md with one section per endpoint with: method, auth, request fields, success body and every error status the handler can return, copied from the source.
3. Run the acceptance checks.
4. Commit to the task branch with the message "docs(web): document the API endpoints".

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

Write `.agents/handoff/TASK-067.report.md` with these fields:

- Files changed: every path, 1 per line.
- Check results: each acceptance command and its exit code.
- Anything unclear: doubts, guesses, steps that did not match the code. Write "none" if there are none.
