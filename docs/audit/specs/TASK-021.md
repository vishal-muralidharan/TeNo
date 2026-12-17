# TASK-021: Record link clicks for cart items on the right path

Format rules: every path and every command is 1 bullet with 1 backticked item. Keep the section names. The check script reads only this format.

Generated from the audit task BUG-007 in `docs/audit/AUDIT_TASKS.md`. Batch 4. Start it with `/handoff Implement docs/audit/specs/TASK-021.md`. `/handoff` cuts the branch, commits the failing tests listed here, and writes the real spec in `.agents/handoff/`.

## Target repo

- `/Users/VM/Projects - Curr/TeNo`

## Branch

- Name: `fix/cart-click-count-path`
- Base: `master`

## Context

Audit task BUG-007 (P2, Correctness and Bugs). recordLinkOpen ignores collectionName and always calls updateLink, so a click on a cart item updates a document in the links collection with the cart item id.
Why it matters: Click counts for cart items are never stored (Settings stats read clickCount from cartItems) and every cart click logs an error.
Full evidence and acceptance criteria: docs/audit/AUDIT_TASKS.md, section BUG-007.

## Files you may touch

- `teno-web/src/App.jsx`
- `teno-extension/src/App.jsx`

## Steps

1. In teno-web App.jsx replace dbApi.updateLink(link.id, {...}) in recordLinkOpen with dbApi.updateEntry(collectionName, link.id, {...}) keeping the same payload.
2. In teno-extension App.jsx make the identical change in recordLinkOpen.
3. Run the acceptance checks.
4. Commit to the task branch with the message "fix(web): count cart clicks on the cart path".

## Tests already written

Written first and committed on the branch. Do not edit them.

- `teno-web/tests/App.recordLinkOpen.test.jsx`

## Acceptance checks

Each command runs in the target repo. Exit 0 means pass.

- `cd teno-web && npm run lint`
- `cd teno-web && npm run test`
- `cd teno-web && npm run build`
- `cd teno-extension && npm run lint`
- `cd teno-extension && npm run build`

## Test cases

Test cases for `teno-web/tests/App.recordLinkOpen.test.jsx`:
  - an open from collection cart_items calls updateEntry with cart_items
  - an open from saved_links calls updateEntry with saved_links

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

Write `.agents/handoff/TASK-021.report.md` with these fields:

- Files changed: every path, 1 per line.
- Check results: each acceptance command and its exit code.
- Anything unclear: doubts, guesses, steps that did not match the code. Write "none" if there are none.
