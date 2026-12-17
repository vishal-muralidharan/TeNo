# TASK-055: Correct the README and feature docs so they match the code

Format rules: every path and every command is 1 bullet with 1 backticked item. Keep the section names. The check script reads only this format.

Generated from the audit task DOC-001 in `docs/audit/AUDIT_TASKS.md`. Batch 11. Start it with `/handoff Implement docs/audit/specs/TASK-055.md`. `/handoff` cuts the branch, commits the failing tests listed here, and writes the real spec in `.agents/handoff/`.

## Target repo

- `/Users/VM/Projects - Curr/TeNo`

## Branch

- Name: `docs/readme-and-features-accuracy`
- Base: `master`

## Context

Audit task DOC-001 (P2, Documentation). The README lists native desktop alert timers and a background service worker that the code does not have, states 13 test files and about 342 tests (actual 15 and 443), a manifest in public that does not exist, and MIT while package.json says ISC and no LICENSE file exists.
Why it matters: New contributors follow steps that fail, and reviewers rely on wrong claims about features.
Full evidence and acceptance criteria: docs/audit/AUDIT_TASKS.md, section DOC-001.

## Files you may touch

- `README.md`
- `docs/features/core-modules.md`
- `docs/features/dual-theme-system.md`
- `docs/features/settings-and-compliance.md`

## Steps

1. In README.md update the features list (remove the native desktop alerts and background timers claims), the test section (15 files, 443 tests, and the commands test:rules and test:coverage with the Java and Firebase CLI requirement), and the project structure (extension public has no manifest; state that explicitly).
2. In docs/features/core-modules.md replace LinkList and CartList with LinkStorer (collectionName saved_links or cart_items).
3. In docs/features/dual-theme-system.md replace base.css with the tokens in teno-web/src/index.css.
4. In docs/features/settings-and-compliance.md replace api/deleteAccount.js with api/delete-account.js and teno-export.json with teno-data-export-DATE.json from DPDPPage.jsx, and describe where export and deletion live (DPDPPage and SettingsPage).
5. Run the acceptance checks.
6. Commit to the task branch with the message "docs(agents): align the README and feature docs with the code".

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

Write `.agents/handoff/TASK-055.report.md` with these fields:

- Files changed: every path, 1 per line.
- Check results: each acceptance command and its exit code.
- Anything unclear: doubts, guesses, steps that did not match the code. Write "none" if there are none.
