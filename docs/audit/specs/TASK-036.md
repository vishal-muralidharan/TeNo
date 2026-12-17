# TASK-036: Add a secret scan and a dependency audit to CI

Format rules: every path and every command is 1 bullet with 1 backticked item. Keep the section names. The check script reads only this format.

Generated from the audit task CI-003 in `docs/audit/AUDIT_TASKS.md`. Batch 7. Start it with `/handoff Implement docs/audit/specs/TASK-036.md`. `/handoff` cuts the branch, commits the failing tests listed here, and writes the real spec in `.agents/handoff/`.

## Target repo

- `/Users/VM/Projects - Curr/TeNo`

## Branch

- Name: `ci/secret-scan-and-audit`
- Base: `master`

## Context

Audit task CI-003 (P2, Build, CI/CD, and Deploy). CI runs lint, test and build only.
Why it matters: The same leak and the same vulnerabilities can come back unnoticed.
Full evidence and acceptance criteria: docs/audit/AUDIT_TASKS.md, section CI-003.

## Files you may touch

- `.github/workflows/ci.yml`
- `.gitleaks.toml`

## Steps

1. Create .gitleaks.toml with title "teno" and [extend] useDefault = true.
2. In ci.yml add a job security: checkout with fetch-depth 0, gitleaks/gitleaks-action@v2 (env GITHUB_TOKEN), then actions/setup-node and steps running npm audit --audit-level=high in teno-web and in teno-extension.
3. Run the acceptance checks.
4. Commit to the task branch with the message "ci(agents): scan for secrets and audit dependencies".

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

Write `.agents/handoff/TASK-036.report.md` with these fields:

- Files changed: every path, 1 per line.
- Check results: each acceptance command and its exit code.
- Anything unclear: doubts, guesses, steps that did not match the code. Write "none" if there are none.
