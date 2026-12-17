# TASK-038: Document and script how the admin custom claim is granted

Format rules: every path and every command is 1 bullet with 1 backticked item. Keep the section names. The check script reads only this format.

Generated from the audit task CFG-002 in `docs/audit/AUDIT_TASKS.md`. Batch 7. Start it with `/handoff Implement docs/audit/specs/TASK-038.md`. `/handoff` cuts the branch, commits the failing tests listed here, and writes the real spec in `.agents/handoff/`.

## Target repo

- `/Users/VM/Projects - Curr/TeNo`

## Branch

- Name: `feat/admin-claim-script`
- Base: `master`

## Context

Audit task CFG-002 (P2, Configuration). The admin panel is shown to the user whose uid equals VITE_ADMIN_UID (a client bundle value), but the rules allow feature flag writes only for tokens with the admin custom claim.
Why it matters: The toggles show but their writes fail with permission-denied, and the failure is only logged (FeatureFlagContext.setFlag).
Full evidence and acceptance criteria: docs/audit/AUDIT_TASKS.md, section CFG-002.

## Files you may touch

- `scripts/set-admin-claim.js`
- `README.md`

## Steps

1. Create scripts/set-admin-claim.js (ES module). It reads FIREBASE_SERVICE_ACCOUNT from process.env, takes the uid from process.argv[2], prints usage and exits 1 when missing, and with --dry-run only prints what it would do. Otherwise it initialises firebase-admin with cert(JSON.parse(...)) and calls getAuth().setCustomUserClaims(uid, { admin: true }). It must never print the service account.
2. In README.md add a section "Admin claim" with the command node scripts/set-admin-claim.js UID --dry-run and a note that the user must sign out and in again.
3. Run node --check scripts/set-admin-claim.js and the acceptance checks. Do not execute the script.
4. Commit to the task branch with the message "feat(firebase): add a script to grant the admin claim".

## Tests already written

None. The acceptance checks are the gate.

## Acceptance checks

Each command runs in the target repo. Exit 0 means pass.

- `cd teno-web && npm run lint`
- `cd teno-web && npm run test`
- `cd teno-web && npm run build`
- `node --check scripts/set-admin-claim.js`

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

Write `.agents/handoff/TASK-038.report.md` with these fields:

- Files changed: every path, 1 per line.
- Check results: each acceptance command and its exit code.
- Anything unclear: doubts, guesses, steps that did not match the code. Write "none" if there are none.
