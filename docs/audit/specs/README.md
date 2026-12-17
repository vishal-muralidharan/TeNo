# Audit specs for /execute

64 specs, one per runnable task of `docs/audit/AUDIT_TASKS.md`, in 13 batches. Each file follows `.agents/handoff/TEMPLATE.md` exactly (the sections that `check.sh` reads), with the branch, the allowlist of files (at most 5), literal steps, the tests to write first and the acceptance commands.

These files are the input of `/handoff`, not the final handoff specs: `.agents/handoff/TASK-*.md` and `INDEX.md` are gitignored and are created by `/handoff`, which also cuts the branch and commits the failing tests.

Run one batch at a time (see section 8 of the audit): for each task in table order `/handoff Implement docs/audit/specs/TASK-NNN.md`, then `bash .agents/handoff/queue-check.sh ...`, then `/execute`, then `/review-handoff`, merge, next batch. The file numbers match `.agents/handoff` numbers only when the tasks are run in order. The audit id in `tasks.json` (`id`) is the stable key; `handoff_id` is indicative.

Tasks that cannot be run by an agent are not here. They have `"executable": false` in `tasks.json` and an owner decision listed in section 9.
