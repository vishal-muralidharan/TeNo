# TASK-013: Add security headers and a Content-Security-Policy (report-only first) to both Vercel configs

Format rules: every path and every command is 1 bullet with 1 backticked item. Keep the section names. The check script reads only this format.

Generated from the audit task SEC-008 in `docs/audit/AUDIT_TASKS.md`. Batch 2. Start it with `/handoff Implement docs/audit/specs/TASK-013.md`. `/handoff` cuts the branch, commits the failing tests listed here, and writes the real spec in `.agents/handoff/`.

## Target repo

- `/Users/VM/Projects - Curr/TeNo`

## Branch

- Name: `chore/vercel-security-headers`
- Base: `master`

## Context

Audit task SEC-008 (P2, Security). Neither vercel.json sets any response header: no CSP, X-Content-Type-Options, Referrer-Policy, frame protection, Permissions-Policy or HSTS.
Why it matters: No defence in depth against XSS (see SEC-007), clickjacking of the delete-account and share screens, or MIME sniffing.
Full evidence and acceptance criteria: docs/audit/AUDIT_TASKS.md, section SEC-008.

## Files you may touch

- `teno-web/vercel.json`
- `teno-extension/vercel.json`

## Steps

1. In teno-web/vercel.json add a top-level "headers" array with one entry {"source": "/(.*)", "headers": [...]}. Headers: X-Content-Type-Options nosniff; Referrer-Policy strict-origin-when-cross-origin; X-Frame-Options DENY; Permissions-Policy "camera=(), microphone=(), geolocation=()"; Strict-Transport-Security "max-age=31536000"; Content-Security-Policy-Report-Only with the allowlist from the task fix text.
2. Add the identical headers array to teno-extension/vercel.json.
3. Keep the existing rewrites unchanged.
4. Run the acceptance checks.
5. Commit to the task branch with the message "chore(web): add security headers to the Vercel config".

## Tests already written

Written first and committed on the branch. Do not edit them.

- `teno-web/tests/config/vercel.test.js`

## Acceptance checks

Each command runs in the target repo. Exit 0 means pass.

- `cd teno-web && npm run lint`
- `cd teno-web && npm run test`
- `cd teno-web && npm run build`

## Test cases

Test cases for `teno-web/tests/config/vercel.test.js`:
  - teno-web/vercel.json has the five security headers and a report-only CSP
  - teno-extension/vercel.json has the same
  - both keep their rewrites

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

Write `.agents/handoff/TASK-013.report.md` with these fields:

- Files changed: every path, 1 per line.
- Check results: each acceptance command and its exit code.
- Anything unclear: doubts, guesses, steps that did not match the code. Write "none" if there are none.
