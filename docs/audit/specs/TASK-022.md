# TASK-022: Create the user profile safely so accepting the terms cannot fail on a missing document

Format rules: every path and every command is 1 bullet with 1 backticked item. Keep the section names. The check script reads only this format.

Generated from the audit task BUG-008 in `docs/audit/AUDIT_TASKS.md`. Batch 4. Start it with `/handoff Implement docs/audit/specs/TASK-022.md`. `/handoff` cuts the branch, commits the failing tests listed here, and writes the real spec in `.agents/handoff/`.

## Target repo

- `/Users/VM/Projects - Curr/TeNo`

## Branch

- Name: `fix/terms-accept-missing-profile`
- Base: `master`

## Context

Audit task BUG-008 (P2, Correctness and Bugs). Sign-up creates the Auth user, then updates the profile, then writes users/{uid}.
Why it matters: A failed or interrupted sign-up leaves an account that cannot get past the terms modal.
Full evidence and acceptance criteria: docs/audit/AUDIT_TASKS.md, section BUG-008.

## Files you may touch

- `teno-web/src/api/user.js`
- `teno-web/src/components/TermsAgreementModal.jsx`

## Steps

1. In user.js import setDoc and change acceptTermsAndConditions to setDoc(userRef, { uid: user.uid, email: user.email || "", name: user.displayName || "", agreed_to_terms: true, updatedAt: new Date().toISOString() }, { merge: true }).
2. In TermsAgreementModal.jsx import setDoc instead of updateDoc and write the same fields with merge: true.
3. Add state error (string). In the catch set error to "could not save, try again." and render it as a p with role alert above the button.
4. Run the acceptance checks.
5. Commit to the task branch with the message "fix(web): accept terms with merge so a missing profile is created".

## Tests already written

Written first and committed on the branch. Do not edit them.

- `teno-web/tests/components/TermsAgreementModal.test.jsx`

## Acceptance checks

Each command runs in the target repo. Exit 0 means pass.

- `cd teno-web && npm run lint`
- `cd teno-web && npm run test`
- `cd teno-web && npm run build`

## Test cases

Test cases for `teno-web/tests/components/TermsAgreementModal.test.jsx`:
  - accept calls setDoc with merge true and the uid
  - a rejected write shows the error text and re-enables the button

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

Write `.agents/handoff/TASK-022.report.md` with these fields:

- Files changed: every path, 1 per line.
- Check results: each acceptance command and its exit code.
- Anything unclear: doubts, guesses, steps that did not match the code. Write "none" if there are none.
