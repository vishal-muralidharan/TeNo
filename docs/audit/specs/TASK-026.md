# TASK-026: Make prompt version writes atomic and bounded

Format rules: every path and every command is 1 bullet with 1 backticked item. Keep the section names. The check script reads only this format.

Generated from the audit task BUG-011 in `docs/audit/AUDIT_TASKS.md`. Batch 5. Start it with `/handoff Implement docs/audit/specs/TASK-026.md`. `/handoff` cuts the branch, commits the failing tests listed here, and writes the real spec in `.agents/handoff/`.

## Target repo

- `/Users/VM/Projects - Curr/TeNo`

## Branch

- Name: `fix/prompt-versions-transaction`
- Base: `master`

## Context

Audit task BUG-011 (P2, Correctness and Bugs). addPromptVersion builds the new array from versions the caller read earlier and writes the whole array.
Why it matters: Prompt history is lost in shared labels, and a long-lived prompt eventually cannot be saved.
Full evidence and acceptance criteria: docs/audit/AUDIT_TASKS.md, section BUG-011.

## Files you may touch

- `teno-web/src/lib/db.js`

## Steps

1. In db.js import runTransaction from firebase/firestore.
2. Rewrite addPromptVersion(id, { content }) to run runTransaction(db, async (tx) => {...}): read the prompt document, take versions from getPromptVersions(snapshot.data()), throw new Error("Version limit reached") when length >= 200, compute getNextVersionId, and tx.update the document with versions, currentVersionId, content and updatedAt: serverTimestamp(). Keep the existingVersions parameter accepted but unused so callers do not break.
3. Rewrite restorePromptVersion(id, versionId) the same way, reading versions from the stored document, throwing the existing "not found" error when absent.
4. Run the acceptance checks.
5. Commit to the task branch with the message "fix(prompts): append prompt versions in a transaction".

## Tests already written

Written first and committed on the branch. Do not edit them.

- `teno-web/tests/lib/db.versions.test.js`

## Acceptance checks

Each command runs in the target repo. Exit 0 means pass.

- `cd teno-web && npm run lint`
- `cd teno-web && npm run test`
- `cd teno-web && npm run build`

## Test cases

Test cases for `teno-web/tests/lib/db.versions.test.js`:
  - addPromptVersion reads inside a transaction and appends to the stored versions
  - a stored list of 200 versions rejects with Version limit reached
  - restorePromptVersion uses the stored versions, not the argument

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

Write `.agents/handoff/TASK-026.report.md` with these fields:

- Files changed: every path, 1 per line.
- Check results: each acceptance command and its exit code.
- Anything unclear: doubts, guesses, steps that did not match the code. Write "none" if there are none.
