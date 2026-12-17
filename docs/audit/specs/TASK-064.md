# TASK-064: Add timeouts and tolerate non-JSON responses in the API calls from the client

Format rules: every path and every command is 1 bullet with 1 backticked item. Keep the section names. The check script reads only this format.

Generated from the audit task ERR-003 in `docs/audit/AUDIT_TASKS.md`. Batch 13. Start it with `/handoff Implement docs/audit/specs/TASK-064.md`. `/handoff` cuts the branch, commits the failing tests listed here, and writes the real spec in `.agents/handoff/`.

## Target repo

- `/Users/VM/Projects - Curr/TeNo`

## Branch

- Name: `fix/fetch-timeouts`
- Base: `master`

## Context

Audit task ERR-003 (P3, Error Handling and Resilience). No fetch has a timeout or AbortController.
Why it matters: The join and delete screens hang forever on a stalled request and show cryptic errors on a bad deploy.
Full evidence and acceptance criteria: docs/audit/AUDIT_TASKS.md, section ERR-003.

## Files you may touch

- `teno-web/src/lib/fetchJson.js`
- `teno-web/src/pages/JoinSharedLabelPage.jsx`
- `teno-web/src/api/user.js`
- `teno-web/src/api/labels.js`
- `teno-web/vercel.json`

## Steps

1. Create teno-web/src/lib/fetchJson.js exporting fetchJson(url, options = {}, timeoutMs = 15000): create an AbortController, set a timer that aborts, call fetch with the signal, clear the timer, throw Error("request timed out") on AbortError, throw Error("unexpected server response") when content-type does not include application/json, parse the body, and throw Error(body.error || "request failed") when !response.ok. Return the body.
2. Replace the fetch and response handling in JoinSharedLabelPage.jsx, deleteUserAccount in user.js and removeLabelMember in labels.js with fetchJson.
3. In vercel.json change the rewrite source to "/((?!api/).*)".
4. Run the acceptance checks.
5. Commit to the task branch with the message "fix(web): time out and validate API responses".

## Tests already written

Written first and committed on the branch. Do not edit them.

- `teno-web/tests/lib/fetchJson.test.js`

## Acceptance checks

Each command runs in the target repo. Exit 0 means pass.

- `cd teno-web && npm run lint`
- `cd teno-web && npm run test`
- `cd teno-web && npm run build`

## Test cases

Test cases for `teno-web/tests/lib/fetchJson.test.js`:
  - aborts after the timeout with request timed out
  - html content type throws unexpected server response
  - an error body message is thrown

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

Write `.agents/handoff/TASK-064.report.md` with these fields:

- Files changed: every path, 1 per line.
- Check results: each acceptance command and its exit code.
- Anything unclear: doubts, guesses, steps that did not match the code. Write "none" if there are none.
