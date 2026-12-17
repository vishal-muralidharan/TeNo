# TASK-012: Refuse to open saved URLs that are not http or https

Format rules: every path and every command is 1 bullet with 1 backticked item. Keep the section names. The check script reads only this format.

Generated from the audit task SEC-007 in `docs/audit/AUDIT_TASKS.md`. Batch 2. Start it with `/handoff Implement docs/audit/specs/TASK-012.md`. `/handoff` cuts the branch, commits the failing tests listed here, and writes the real spec in `.agents/handoff/`.

## Target repo

- `/Users/VM/Projects - Curr/TeNo`

## Branch

- Name: `fix/safe-open-urls`
- Base: `master`

## Context

Audit task SEC-007 (P2, Security). The add and edit forms prefix https:// when the scheme is not http(s), but nothing checks the URL when it is opened, and the rules accept any string for url.
Why it matters: Opening a poisoned link in a shared label can run script in the app origin (session data and Firebase tokens are in that origin).
Full evidence and acceptance criteria: docs/audit/AUDIT_TASKS.md, section SEC-007.

## Files you may touch

- `teno-web/src/lib/url.js`
- `teno-web/src/components/LinkStorer.jsx`
- `teno-extension/src/components/LinkStorer.jsx`
- `teno-web/src/components/Terminal.jsx`
- `teno-extension/src/components/Terminal.jsx`

## Steps

1. Create teno-web/src/lib/url.js exporting isSafeHttpUrl(value): return false when value is not a string; try new URL(value) and return protocol === "http:" || protocol === "https:"; return false in the catch.
2. In teno-web LinkStorer.jsx handleOpen, after the onLinkOpen call, return early when !isSafeHttpUrl(link.url). Change window.open(link.url, "_blank") to window.open(link.url, "_blank", "noopener,noreferrer") and remove the win.blur and focus lines that depend on its return value.
3. In teno-extension LinkStorer.jsx handleOpen add the same early return before the chrome.tabs and chrome.windows calls, importing from ../lib/url (symlink to the web lib).
4. In both Terminal.jsx files wrap the existing window.open(chosenLink.url, ...) call in if (isSafeHttpUrl(chosenLink.url)).
5. Run the acceptance checks.
6. Commit to the task branch with the message "fix(web): only open http and https links".

## Tests already written

Written first and committed on the branch. Do not edit them.

- `teno-web/tests/lib/url.test.js`

## Acceptance checks

Each command runs in the target repo. Exit 0 means pass.

- `cd teno-web && npm run lint`
- `cd teno-web && npm run test`
- `cd teno-web && npm run build`
- `cd teno-extension && npm run lint`
- `cd teno-extension && npm run build`

## Test cases

Test cases for `teno-web/tests/lib/url.test.js`:
  - accepts https://a.com and http://a.com/x?y=1
  - rejects javascript:alert(1), data:text/html,x, vbscript:x, empty string, null and a relative path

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

Write `.agents/handoff/TASK-012.report.md` with these fields:

- Files changed: every path, 1 per line.
- Check results: each acceptance command and its exit code.
- Anything unclear: doubts, guesses, steps that did not match the code. Write "none" if there are none.
