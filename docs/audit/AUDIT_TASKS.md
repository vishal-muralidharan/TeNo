# TeNo full project audit

- **Repository:** vishal-muralidharan/TeNo
- **Audited commit:** `17215634cb0d089152ac304395f19ab3bb52e152` (`1721563`) on `master`
- **Date:** 2026-12-17
- **Branch:** `audit/full-audit-2026-12-17`
- **Mode:** read only. Nothing outside `docs/audit/` was changed. No production system was touched.
- **Companion files:** `docs/audit/tasks.json` (machine readable), `docs/audit/specs/TASK-NNN.md` (one `/execute` spec per runnable task)

## 1. Executive summary

TeNo is a React 19 and Firebase product with a web dashboard and a Chrome extension popup, about 26,000 lines in 148 project files, and its install, lint, build and 443 unit tests all pass on a clean checkout. The serious problems are in the shared-label feature and its Firestore rules: removing a member in the UI does not revoke access (SEC-001), every member can read the invite token (SEC-006), the legacy shared collections let a viewer escalate (SEC-004), and a wildcard in the `users/{userId}` rule lets any user edit their own quota and admin fields and delete their profile (SEC-003). SEC-003, SEC-004 and the token read in SEC-006 were reproduced on the local Firestore emulator with demo project ids only. Data handling has gaps that matter for a product that publishes privacy and DPDP pages: account deletion leaves data behind (DATA-001), the export omits prompts and settings (DATA-003), sign-up records consent that was never asked for (LEGAL-001), and the legal pages still contain placeholders (LEGAL-002). The `new_db_schema` flag cannot be read by the web app, so the root-collection schema, the shared items and the rules written for them are mostly unreachable from the UI (BUG-001, BUG-002, BUG-003). The quality gates are weaker than they look: coverage is 41% against a configured 100% threshold that no CI step runs, the rules tests are not in CI, and both apps have 4 high-severity `npm audit` findings. Under the brief's secret rule the audit records a second P0, SEC-002: a Firebase web config and an admin uid sit in git history (file, commit, line and type only; no value is written anywhere), while no private key, service account, token or password was found in the tree or in history. The audit has 69 tasks (2 P0, 16 P1, 35 P2, 16 P3); 64 are written as `/execute` specs in 13 dependency-ordered batches and 5 need an owner decision or console access. Start with batch 1 of section 8 and the owner action SEC-002.

## 2. Stats

| Category | P0 | P1 | P2 | P3 | Total |
| --- | ---: | ---: | ---: | ---: | ---: |
| A. Security | 2 | 5 | 5 | - | 12 |
| B. Data and Privacy | - | 3 | 1 | 1 | 5 |
| C. Correctness and Bugs | - | 3 | 7 | 1 | 11 |
| D. Error Handling and Resilience | - | - | 2 | 1 | 3 |
| E. Inconsistencies | - | - | 2 | 2 | 4 |
| F. Architecture and Maintainability | - | - | 1 | 2 | 3 |
| G. Performance | - | - | 1 | 1 | 2 |
| H. Testing | - | - | 2 | 1 | 3 |
| I. Dependencies and Supply Chain | - | 1 | - | 1 | 2 |
| J. Build, CI/CD, and Deploy | - | 2 | 1 | 1 | 4 |
| K. Configuration | - | - | 3 | - | 3 |
| L. Observability | - | - | 1 | - | 1 |
| M. Frontend, UX, and Accessibility | - | - | 2 | 1 | 3 |
| N. API and Contracts | - | - | 1 | 1 | 2 |
| O. Database | - | - | 3 | 1 | 4 |
| P. AI and LLM Usage | - | - | - | - | 0 |
| Q. Documentation | - | - | 1 | 2 | 3 |
| R. Legal and Licensing | - | 2 | 2 | - | 4 |
| **All** | **2** | **16** | **35** | **16** | **69** |

| Type | Count |
| --- | ---: |
| Liability | 33 |
| Improvement | 24 |
| Inconsistency | 12 |

| Effort | Count |
| --- | ---: |
| S | 37 |
| M | 30 |
| L | 2 |

| Run mode | Count |
| --- | ---: |
| Runnable with `/execute` (spec in `docs/audit/specs/`) | 64 |
| Owner decision or console access needed (not runnable) | 5 |

## 3. Top 10

1. **SEC-001** (P0, effort M) Make kick and leave actually revoke label access by calling /api/removeMember. The share modal removes a member by deleting one map key, but Firestore access is decided by `memberUids`. A removed member keeps reading every item. The server endpoint that does it correctly has no caller.
2. **SEC-002** (P0, effort S) Record the committed Firebase web config in git history and confirm key restrictions (brief rule 4). Brief rule 4: a committed `.env` and a hardcoded Firebase web key sit in git history (type and commit only, no value recorded). Firebase web keys are public by design, so the action is to confirm key restrictions and App Check.
3. **SEC-003** (P1, effort S) Stop the users/{userId} wildcard from overriding the protected-field and delete guards. Verified on the local emulator: the `/{document=**}` wildcard inside `users/{userId}` also matches the user document, so any user can raise their own quota, set `isAdmin` or `subscription`, and delete their own profile.
4. **SEC-004** (P1, effort S) Lock down the legacy shared_labels and shared_links rules. Verified on the emulator: on the legacy `shared_labels` and `shared_links` rules a viewer can add an outsider, edit and delete the label and its links.
5. **SEC-006** (P1, effort M) Store invite tokens in an owner-only document and let joinLabel read it (backend half). Any member, viewers included, can read the invite token and add editors. Split into a backend half (SEC-006) and a UI half (SEC-012).
6. **DATA-001** (P1, effort M) Make account deletion remove all of the user's own data in pages and stop before deleting the Auth user if any step fails. Account deletion runs in one unpaginated batch, skips whole data sets, and deletes the Auth user even when a step failed.
7. **BUG-001** (P1, effort M) Make the new_db_schema flag reachable and read it from the same place in web and extension. The `new_db_schema` flag is not in the web flag defaults, so the web cannot read it and the web and extension disagree on where flags live. The root-collection schema and its rules are effectively unreachable.
8. **LEGAL-001** (P1, effort M) Collect real terms consent at sign-up instead of writing agreed_to_terms true. Sign-up writes `agreed_to_terms: true` without showing any consent control. The privacy and terms pages still carry placeholders.
9. **CI-001** (P1, effort M) Run the Firestore rules tests in CI and declare firebase-tools as a dev dependency. The 83 Firestore rules tests (they pass locally) are not run in CI, and `firebase-tools` is not a declared dependency, so the most fragile area has no gate.
10. **DEP-001** (P1, effort S) Fix the high-severity npm audit findings in both apps. `npm audit` reports 4 high findings in each app (firebase, firestore, grpc-js). All have a fix available.

## 4. Quick wins (P0 to P2, effort S)

- **SEC-002** (P0) Record the committed Firebase web config in git history and confirm key restrictions (brief rule 4) — owner action
- **SEC-003** (P1) Stop the users/{userId} wildcard from overriding the protected-field and delete guards — `TASK-005`, batch 1
- **SEC-004** (P1) Lock down the legacy shared_labels and shared_links rules — `TASK-009`, batch 2
- **SEC-005** (P1) Replace 32-bit and 48-bit invite tokens with 128-bit tokens and rotate them when sharing is switched off — `TASK-010`, batch 2
- **BUG-002** (P1) Hide the share button on links, cart and reminders until their items can be shared — `TASK-008`, batch 1
- **DEP-001** (P1) Fix the high-severity npm audit findings in both apps — `TASK-011`, batch 2
- **LEGAL-002** (P1) Fill the legal placeholders that are shown to users — owner action
- **SEC-009** (P2) Ignore service account files and the migration credentials folder — `TASK-016`, batch 3
- **BUG-004** (P2) Unsubscribe the user-profile listener when the user changes or signs out — `TASK-018`, batch 3
- **BUG-006** (P2) Use sortKey in the extension LinkStorer and align the favorite timestamp type — `TASK-020`, batch 4
- **BUG-007** (P2) Record link clicks for cart items on the right path — `TASK-021`, batch 4
- **BUG-008** (P2) Create the user profile safely so accepting the terms cannot fail on a missing document — `TASK-022`, batch 4
- **BUG-009** (P2) Remove the extension migrateExistingData that queries whole root collections at every login — `TASK-025`, batch 5
- **BUG-010** (P2) Do not send labelId and memberUids when updating an existing prompt — `TASK-023`, batch 4
- **ERR-001** (P2) Add an error boundary so a render error does not blank the whole app — `TASK-027`, batch 5
- **ARCH-004** (P2) Share the App helper functions that web and extension both copy — `TASK-029`, batch 6
- **INC-001** (P2) Apply the same password policy on sign-up and in the settings page — `TASK-050`, batch 10
- **ARCH-001** (P2) Delete the unmounted shared-label components and the dead status branches — `TASK-030`, batch 6
- **PERF-001** (P2) Stop re-rendering the whole app 25 times a second while the timer runs — `TASK-035`, batch 7
- **TEST-001** (P2) Make the coverage gate real: set achievable thresholds and run them in CI — `TASK-031`, batch 6
- **CI-003** (P2) Add a secret scan and a dependency audit to CI — `TASK-036`, batch 7
- **CFG-001** (P2) Fail early with a clear message when the Firebase client config is missing — `TASK-037`, batch 7
- **CFG-002** (P2) Document and script how the admin custom claim is granted — `TASK-038`, batch 7
- **UX-001** (P2) Label the login and sign-up fields and add autocomplete attributes — `TASK-040`, batch 8
- **DB-003** (P2) Fix the data migration script: reuse of a committed batch, no idempotency, exit code 0 on failure — `TASK-043`, batch 8
- **LEGAL-004** (P2) Add a LICENSE file and make the license field consistent — `TASK-048`, batch 9

## 5. Project overview


**What it is.** A dual-theme productivity workspace (links, cart, reminders, timer, versioned AI-prompt vault, shared labels) delivered as a Vite web app on Vercel and a Chrome extension popup. Both use one Firebase project (Auth + Firestore).

**Stack.** React 19, React Router 7, Vite 8, plain CSS, ESLint 10, Vitest 5 with Testing Library and jsdom (web only), Firebase client SDK 13, `firebase-admin` 14 in Vercel functions. Plain JavaScript, no TypeScript, no typecheck.

**Structure**

| Path | Role |
|---|---|
| `teno-web/src` | Pages, components, `lib/db.js` (the `TeNoDatabase` data layer), contexts, per-theme labels in `utils/uiConfig.jsx` |
| `teno-web/api` | Vercel functions: `joinLabel.js`, `removeMember.js`, `delete-account.js` (Admin SDK) |
| `teno-web/tests` | 15 Vitest files, 443 tests, plus 2 rules test files (83 tests) run through the emulator |
| `teno-extension/src` | Popup app. `src/lib` is a symlink to `teno-web/src/lib` |
| `firestore.rules`, `firestore.indexes.json`, `firebase.json` | Firestore config at the root |
| `migrations/` | One-off data scripts and rollout documents |
| `docs/features/` | Feature docs (partly stale, see DOC-001) |
| `.agents/`, `.claude/` | Third-party pipeline skills, rules, workflows and the handoff kit used by `/execute` |

**Request flow.** The browser talks to Firestore directly through the client SDK, guarded only by `firestore.rules`. Three operations go through a Vercel function that uses the Admin SDK because the rules cannot express them: joining a label by invite token, removing a member (denormalised `memberUids` on the label and on every item), and deleting an account. Functions authenticate with the Firebase ID token.

**Data model.** Two schemas coexist behind the `new_db_schema` flag: legacy per-user paths `users/{uid}/...` and root collections `labels`, `links`, `cart_items`, `reminders`, `prompts` with `ownerId`, a `memberUids` array and a legacy `members` map of roles (owner, editor, viewer). Legacy `shared_labels` and `shared_links` still have rules.

**Scripts** (run inside each app folder)

| Task | teno-web | teno-extension |
|---|---|---|
| dev | `npm run dev` | `npm run dev` (build watch) |
| lint | `npm run lint` | `npm run lint` |
| test | `npm run test`, `npm run test:coverage`, `npm run test:rules` | none |
| build | `npm run build` | `npm run build` |

**Environment variables** (names only)

| Name | Where | Purpose |
|---|---|---|
| `VITE_FIREBASE_API_KEY`, `_AUTH_DOMAIN`, `_PROJECT_ID`, `_STORAGE_BUCKET`, `_MESSAGING_SENDER_ID`, `_APP_ID`, `_MEASUREMENT_ID` | web and extension, build time | Firebase web config (public by design) |
| `VITE_ADMIN_UID` | web, build time | Shows the admin panel to one uid |
| `FIREBASE_SERVICE_ACCOUNT` | Vercel functions only | Service account JSON on one line |
| `NODE_ENV` | build and API | Standard |

**CI.** `.github/workflows/ci.yml` runs lint and build for the extension, then lint, test and build for the web app. It does not run the rules tests, coverage, an audit, or a secret scan. Dependabot is configured.


## 6. Health check results


| Check | teno-web | teno-extension |
|---|---|---|
| Install (`npm ci`) | ok, deprecation warnings (node-domexception, uuid@9, glob@10), 3 packages with install scripts not covered by allowScripts | ok |
| Lint | pass (exit 0) | pass (exit 0) |
| Typecheck | none exists (plain JS) | none exists |
| Build | pass, warning `INEFFECTIVE_DYNAMIC_IMPORT` for `src/firebase.js` (CI-004). Largest chunks: firestore 497 kB, react 256 kB, index 167 kB | pass. No `manifest.json` in the output (CI-005) |
| Unit tests | 15 files, 443 tests, all pass | none exist (TEST-003) |
| Rules tests (`test:rules`, local emulator, demo project) | 2 files, 83 tests, all pass | not applicable |
| Coverage (`test:coverage`) | **fails**: statements 39.77%, branches 33.99%, functions 38.15%, lines 41.35% against a configured 100% (TEST-001). 0% on App.jsx, delete-account.js, src/api/user.js, ShareModal, Reminders, MembersModal, SettingsPage, LoginPage | none |
| `npm audit` | **11 vulnerabilities (7 moderate, 4 high)**. High: firebase, @firebase/firestore, @firebase/firestore-compat, @grpc/grpc-js. All have a fix (DEP-001) | **5 (1 low, 4 high)**, same firebase chain |
| `npm outdated` | 14 packages (for example vite 8.4.0 to 8.4.4, firebase 13.4.0 to 13.5.1, firebase-admin 14.4.0 to 14.7.0, lucide-react 1.72.0 to 1.94.0) | 7 packages (DEP-002) |

**Secret scan** (names, commits and counts only): the working tree has no private key, service account, token or key pattern. History holds the `teno-web/.env` file (added in 7ea1b53, modified in 4e397e6, untracked in 21d145b) and a hardcoded Firebase web key in `src/firebase.js` (cf4f37f, c85a567). See SEC-002.

**Emulator experiments** (local emulator, demo project ids, no network): user document create, update and delete by its owner with protected fields all succeeded (SEC-003); a viewer changed `memberUids` and deleted documents in the legacy collections (SEC-004); a viewer read `inviteToken` (SEC-006). A scoped wildcard fixed the update and delete cases and confirmed the root cause.

**Not run:** nothing against production, no deploy, no dependency license scan, no browser or accessibility tooling.


## 7. All tasks

Grouped by severity, then category. Every runnable task has a spec in `docs/audit/specs/`. Ids with the same prefix are independent unless "Depends on" says otherwise.

## P0: fix now (security, data loss, or brief rule) (2)

#### A. Security

### [SEC-001] Make kick and leave actually revoke label access by calling /api/removeMember

- **Type:** Liability
- **Category:** A. Security
- **Severity:** P0
- **Effort:** M
- **Confidence:** High
- **Evidence:**
  - `teno-web/src/components/ShareModal.jsx:204-221`
  - `teno-web/src/components/MembersModal.jsx:125`
  - `firestore.rules:121`
  - `firestore.rules:32`
  - `teno-web/api/removeMember.js:32`
  - Command: git grep -n removeMember -- teno-web/src teno-extension/src returns no caller (the API exists but no UI calls it)
  - `teno-web/src/lib/db.js:372`
- **Problem:** ShareModal removes a member only by deleting members.{uid} from the label document. The memberUids array on the label and on every item is never changed, and Firestore access is decided by memberUids. The server endpoint that does the full removal (api/removeMember.js) is not called from any UI. A non-owner who taps "leave" is also denied by the rules (label updates are owner-only), and the error is only logged.
- **Impact:** A member the owner removes keeps read access to the label and to every item in it, including new items (new items copy label.memberUids). The owner sees the member disappear from the list, so they believe access is revoked. Leaving a label silently fails.
- **Fix:** Add teno-web/src/api/labels.js with removeLabelMember(labelId, targetUid) that POSTs {labelId, targetUid, idToken} to /api/removeMember. In ShareModal.confirmRemove call it instead of dbApi.updateLabel with deleteField, and show the server error inside the confirm overlay. The server already allows the owner to remove anyone and a member to remove themself.
- **Acceptance criteria:**
  - Removing a member in ShareModal sends one POST to /api/removeMember with labelId, targetUid and idToken
  - ShareModal no longer writes members.{uid} deletes through dbApi.updateLabel
  - After the call succeeds, the removed uid is absent from memberUids on the label and its items (covered by tests/api/removeMember.test.js, already passing)
  - A member who taps leave gets the modal closed on success and an error message on failure
  - npm run lint, test and build pass in teno-web
- **Depends on:** none
- **Execute:** `TASK-004` (batch 1), branch `fix/share-modal-remove-member-api`, spec `docs/audit/specs/TASK-004.md`

### [SEC-002] Record the committed Firebase web config in git history and confirm key restrictions (brief rule 4)

- **Type:** Liability
- **Category:** A. Security
- **Severity:** P0
- **Effort:** S
- **Confidence:** High
- **Evidence:**
  - c85a567:src/firebase.js:9 (2026-04-25, Initial commit): hardcoded apiKey matching the pattern AIza[0-9A-Za-z_-]{30,}. Secret type: Firebase web API key. Removed from the file by cf4f37f (2026-04-26, "Security Fix"), so it is in history only. Value not recorded.
  - 7ea1b53:teno-web/.env:1 (2026-07-22): the line matching the same pattern, in a file that held 7 VITE_FIREBASE_* variables (API key, auth domain, project id, storage bucket, sender id, app id, measurement id). Secret type: Firebase web API key plus project identifiers. The file is never opened in the working tree; the line was located with a pattern match that prints only the line number. Value not recorded.
  - 4e397e6:teno-web/.env:9 (2026-08-23): adds VITE_ADMIN_UID. Secret type: user identifier of the admin account. Value not recorded.
  - Commit 21d145b (2026-11-11) "fix(security): stop tracking env files" removed teno-web/.env from the tree (9 lines). It remains reachable in history on the public remote.
  - Command: git grep for AIza, BEGIN PRIVATE KEY, private_key, AKIA, ghp_ across the current tree: no matches. Same scan over git log -G for private keys, ghp_, sk-, xox, AKIA: no matches.
  - `.gitignore:15`
- **Problem:** A real .env and a hardcoded Firebase web API key were committed and remain reachable in history (the remote is public on GitHub). Firebase web keys are public identifiers by design, and no private key, service account, token or password was found in any commit or in the current tree. The brief marks every key P0, so this is P0 by rule. The practical risk is low if the key is restricted.
- **Impact:** An unrestricted web API key can be used to call Identity Toolkit (sign-up, password reset email sends) against the project and drive quota and spam. Anyone can read the committed values from history.
- **Fix:** Owner action in the Google Cloud and Firebase consoles: restrict the web API key to the production web origin and extension origin, enable App Check for Firestore and Auth, confirm no service account JSON was ever committed (the scans found none). A history rewrite is not needed for a public key and is an owner decision. The agent task that adds a secret scan to CI is CI-003.
- **Acceptance criteria:**
  - Owner confirms the browser key has HTTP referrer restrictions
  - Owner confirms App Check enforcement status for Firestore and Auth
  - Owner records the decision on a history rewrite in the PR that closes this task
- **Depends on:** none
- **Execute:** not runnable. Needs console access to the production Firebase project. Not runnable by an agent.

## P1: fix this sprint (16)

#### A. Security

### [SEC-003] Stop the users/{userId} wildcard from overriding the protected-field and delete guards

- **Type:** Liability
- **Category:** A. Security
- **Severity:** P1
- **Effort:** S
- **Confidence:** High
- **Evidence:**
  - `firestore.rules:98`
  - `firestore.rules:100`
  - `firestore.rules:101`
  - `firestore.rules:105-106`
  - Command (local Firestore emulator, project demo-audit-check, current rules): as user alice, create users/alice with {isAdmin:true, subscription:"pro", max_words:999999} -> ALLOWED; update words_left -> ALLOWED; delete users/alice -> ALLOWED.
  - Command (same run with the wildcard scoped to match /{sub}/{document=**}): update words_left -> DENIED, delete -> DENIED. Create with protected fields stays ALLOWED because the create rule has no field guard.
  - Command: git grep -n "words_left\|max_words\|isAdmin" -- teno-web/src returns only SettingsPage.jsx:51 (a UI gate), so no feature reads the protected fields today.
- **Problem:** Inside match /users/{userId}, the nested match /{document=**} also matches the user document itself (rules version 2 recursive wildcards match zero or more segments). Its blanket owner read/write rule therefore overrides the update guard on subscription, isAdmin, words_left, words_used and max_words and overrides delete: if false. The create rule also has no guard.
- **Impact:** Any signed-in user can write subscription, isAdmin, words_left, words_used or max_words on their own profile and can delete their own profile document. No feature reads these fields yet, so the damage is latent: the first quota or entitlement feature built on them would be forgeable.
- **Fix:** In firestore.rules replace the nested match /{document=**} with match /{subcollection}/{document=**} so it covers only subcollections. Add a protectedUserFields() function and reject those keys on create. Add rules tests.
- **Acceptance criteria:**
  - A user cannot create users/{uid} containing any protected field
  - A user cannot update or remove a protected field and cannot delete users/{uid}
  - A user can still read and write their own settings, cart_items, reminders and saved_links subcollection documents
  - npm run test:rules passes, including the existing 83 tests
- **Depends on:** none
- **Execute:** `TASK-005` (batch 1), branch `fix/users-rules-wildcard`, spec `docs/audit/specs/TASK-005.md`

### [SEC-004] Lock down the legacy shared_labels and shared_links rules

- **Type:** Liability
- **Category:** A. Security
- **Severity:** P1
- **Effort:** S
- **Confidence:** High
- **Evidence:**
  - `firestore.rules:167-172`
  - `firestore.rules:175-179`
  - Command (local emulator, project demo-audit-check2): as a viewer-role member of a shared_labels doc: set memberUids to add an outsider -> ALLOWED; delete the label -> ALLOWED. As that viewer on shared_links: update url -> ALLOWED; delete -> ALLOWED.
  - `teno-web/src/components/SharedLabelsTab.jsx:2`
- **Problem:** The legacy rules let any member (including a viewer) rewrite memberUids, delete the label, and update or delete links. ownerOnlyLabelFields guards only members, inviteToken and isShared, not memberUids. The comment says these are kept for rollback safety, and the only UI that uses them (SharedLabelsTab and below) is never mounted.
- **Impact:** If any legacy shared_labels or shared_links documents still exist in production, any member can add a stranger to them, wipe the label or its links, or destroy the owner data. Roles are not enforced.
- **Fix:** Tighten both blocks: updates and deletes of shared_labels require the owner and must keep memberUids and ownerId unchanged; shared_links updates and deletes require the link owner and must keep memberUids unchanged. Keep read access for members. Add emulator tests.
- **Acceptance criteria:**
  - A non-owner member cannot change memberUids, delete a legacy label, or update or delete a legacy link
  - The owner can still update a label (name, members, isShared, inviteToken) and delete it
  - Members can still read legacy labels and links
  - npm run test:rules passes
- **Depends on:** SEC-003
- **Execute:** `TASK-009` (batch 2), branch `fix/legacy-shared-rules`, spec `docs/audit/specs/TASK-009.md`

### [SEC-005] Replace 32-bit and 48-bit invite tokens with 128-bit tokens and rotate them when sharing is switched off

- **Type:** Liability
- **Category:** A. Security
- **Severity:** P1
- **Effort:** S
- **Confidence:** High
- **Evidence:**
  - `teno-web/src/components/ShareModal.jsx:177`
  - `teno-web/src/components/GenerateInvite.jsx:17`
  - `teno-web/src/components/SharedLabelsTab.jsx:37`
  - `teno-web/src/components/ShareModal.jsx:183`
  - `teno-web/api/joinLabel.js:56`
- **Problem:** Invite tokens are the first UUID segment (8 hex characters, 32 bits) in two places and 12 hex characters (48 bits) in ShareModal. They never expire, are never regenerated, and stay on the label after sharing is turned off. api/joinLabel.js has no attempt limit, and a joiner becomes an editor.
- **Impact:** Guessing a 32-bit token is feasible with a modest request rate from any signed-up account. A link that leaked once stays valid for the life of the label, even if the owner switches sharing off and on.
- **Fix:** Add teno-web/src/lib/inviteToken.js with generateInviteToken() (16 random bytes from crypto.getRandomValues, base64url, 22 characters). Use it in ShareModal. On enable, replace any existing token shorter than 22 characters. On disable, set inviteToken to null so the next enable issues a new token. The two dead call sites are removed by ARCH-001.
- **Acceptance criteria:**
  - generateInviteToken returns 22 base64url characters and never repeats over 10000 draws
  - Enabling sharing on a label with a short or missing token stores a 22 character token
  - Disabling sharing sets inviteToken to null
  - npm run lint, test and build pass in teno-web
- **Depends on:** SEC-001
- **Execute:** `TASK-010` (batch 2), branch `fix/invite-token-entropy`, spec `docs/audit/specs/TASK-010.md`

### [SEC-006] Store invite tokens in an owner-only document and let joinLabel read it (backend half)

- **Type:** Liability
- **Category:** A. Security
- **Severity:** P1
- **Effort:** M
- **Confidence:** Medium
- **Evidence:**
  - `teno-web/src/components/ShareModal.jsx:354`
  - `firestore.rules:117`
  - Command (local emulator, project demo-audit-check2): a viewer-role member reads labels/N1 and receives the inviteToken field -> ALLOWED.
  - `teno-web/api/joinLabel.js:114`
- **Problem:** The label document, including inviteToken, is readable by every member, so any viewer or editor can copy the token and invite others. joinLabel gives every joiner the editor role.
- **Impact:** A viewer can add anyone as an editor, so the owner cannot limit who edits. Roles are not enforceable while the token is readable.
- **Fix:** Store the token in labels/{labelId}/private/invite (owner-only read and write in the rules). joinLabel looks it up with a collection-group query on private.token (add the index override) and falls back to the legacy label field, so old links keep working. The UI half is SEC-012. This backend half is safe to ship alone because nothing reads the new document yet.
- **Acceptance criteria:**
  - A non-owner member cannot read labels/{id}/private/invite
  - The owner can create, rotate and read it
  - joinLabel joins by token for a label that has the private document and for a label that still holds the legacy inviteToken field
  - npm run test:rules, lint, test and build pass
- **Depends on:** SEC-005, SEC-004
- **Execute:** `TASK-014` (batch 3), branch `feat/invite-token-private-doc`, spec `docs/audit/specs/TASK-014.md`

### [SEC-012] Show and write the invite link in the owner-only document (UI half of SEC-006)

- **Type:** Liability
- **Category:** A. Security
- **Severity:** P1
- **Effort:** M
- **Confidence:** Medium
- **Evidence:**
  - `teno-web/src/components/ShareModal.jsx:354`
  - `teno-web/src/components/ShareModal.jsx:175`
- **Problem:** After SEC-006 the private document exists, but ShareModal still writes inviteToken on the label and shows the invite link to every member, viewers included.
- **Impact:** The token stays readable by all members until the UI stops writing it to the label.
- **Fix:** Read the token with dbApi.getInviteToken when the modal opens as owner, write it with dbApi.setInviteToken on enable and rotate, stop writing inviteToken on the label, and render the invite section only for the owner.
- **Acceptance criteria:**
  - Only the owner sees the invite link
  - Enable and rotate write labels/{id}/private/invite and no longer set inviteToken on the label
  - Disabling sharing deletes the private document
  - npm run lint, test and build pass
- **Depends on:** SEC-006, SEC-001
- **Execute:** `TASK-019` (batch 4), branch `fix/invite-link-owner-only`, spec `docs/audit/specs/TASK-019.md`

#### B. Data and Privacy

### [DATA-001] Make account deletion remove all of the user's own data in pages and stop before deleting the Auth user if any step fails

- **Type:** Liability
- **Category:** B. Data and Privacy
- **Severity:** P1
- **Effort:** M
- **Confidence:** High
- **Evidence:**
  - `teno-web/api/delete-account.js:32-39`
  - `teno-web/api/delete-account.js:44-47`
  - `teno-web/api/delete-account.js:61`
  - `teno-web/api/delete-account.js:50`
  - `teno-web/api/delete-account.js:78`
  - Command: npm run test:coverage shows api/delete-account.js at 0% statements and lines (no test file exists).
  - `teno-web/src/api/user.js:47`
- **Problem:** deleteQueryBatch reads one snapshot and commits one batch, so more than 500 documents make the commit throw. Each step has its own try/catch that only logs, and the Auth user is deleted even when earlier steps failed. The code does not touch users/{uid}/saved_links, users/{uid}/settings, the root cart_items, reminders and prompts collections, or the user profile subtree beyond cart_items and reminders. The function has no tests.
- **Impact:** A user who asks for deletion can end up with no account but with their saved links, settings, prompts and reminders still stored. They then cannot sign in to request deletion again. This is a privacy law failure (right to erasure) and cannot be retried.
- **Fix:** Use db.recursiveDelete(db.collection("users").doc(uid)) for the whole user subtree, then delete root documents owned by the user (links, cart_items, reminders, prompts, labels with isShared false) in loops of 450 until a query returns nothing. Any failure returns 500 and leaves the Auth user in place so the call can be retried. Add tests that mock firebase-admin the way tests/api/joinLabel.test.js does.
- **Acceptance criteria:**
  - The user subtree (including saved_links and settings) is deleted with recursiveDelete
  - Root links, cart_items, reminders, prompts and non-shared labels owned by the user are deleted in loops of at most 450 documents until none remain
  - When any delete step throws, the handler returns 500 and deleteUser is not called
  - On success deleteUser is called once and the response is {success: true}
  - Statement coverage of api/delete-account.js is above 90%
- **Depends on:** ARCH-003
- **Execute:** `TASK-034` (batch 7), branch `fix/delete-account-complete`, spec `docs/audit/specs/TASK-034.md`

### [DATA-002] On account deletion, remove the user from other people's labels and handle shared labels they own

- **Type:** Liability
- **Category:** B. Data and Privacy
- **Severity:** P1
- **Effort:** M
- **Confidence:** High
- **Evidence:**
  - `teno-web/api/delete-account.js:55`
  - `teno-web/api/joinLabel.js:113-116`
  - Command: docs/features/settings-and-compliance.md says deletion removes documents where memberUids contains the uid; the code filters on ownerId only.
- **Problem:** Labels the user owns that are shared (isShared true) are not deleted, and the uid, name and email stay in members.{uid} and memberUids of other owners' labels and on their items. The doc says deletion covers memberUids.
- **Impact:** After deletion, collaborators still see the deleted user's name and email, and shared labels owned by the deleted user stay with no owner and no way to manage them.
- **Fix:** After DATA-001: for labels the user is a member of but does not own, call the same logic as api/removeMember (arrayRemove on label and items, delete members.{uid}). For shared labels the user owns, delete the label and its items in all four item collections (decision recorded in OQ-4: delete, not transfer). Share the helper between removeMember.js and delete-account.js in api/_lib/labels.js.
- **Acceptance criteria:**
  - No label or item in any collection lists the deleted uid in memberUids, and no label has members.{uid}
  - Shared labels owned by the user and their items are deleted
  - removeMember behaviour and tests are unchanged
  - npm run test and lint pass
- **Depends on:** DATA-001
- **Execute:** `TASK-039` (batch 8), branch `fix/delete-account-memberships`, spec `docs/audit/specs/TASK-039.md`

### [DATA-003] Make the data export include prompts, links in both schemas, settings and shared items

- **Type:** Liability
- **Category:** B. Data and Privacy
- **Severity:** P1
- **Effort:** M
- **Confidence:** High
- **Evidence:**
  - `teno-web/src/api/user.js:31-37`
  - `teno-web/src/api/user.js:62`
  - `teno-web/src/pages/DPDPPage.jsx:68`
  - Command: npm run test:coverage shows src/api/user.js at 0% (no test).
- **Problem:** exportUserData returns profile, private cart items, reminders, owned labels and owned links only. It omits prompts, users/{uid}/saved_links (the live link storage while new_db_schema is off), users/{uid}/settings, root cart_items and reminders, and labels where the user is a member. The page promises "a complete copy of all your data".
- **Impact:** The DPDP and GDPR access right is not met, and the export of a user who has only old-schema links contains no links at all.
- **Fix:** Extend exportUserData to read saved_links, settings, prompts where memberUids contains the uid and ownerId equals the uid, root cart_items and reminders, and labels the user belongs to (flagged with role). Keep failures from one source from hiding the rest by returning an errors array. Add tests with mocked Firestore.
- **Acceptance criteria:**
  - The export JSON has keys profile, cart_items, reminders, saved_links, settings, links, prompts, labels, shared_cart_items, shared_reminders
  - A user with only old-schema links gets those links in the export
  - An error reading one source is reported in an errors array and the other sources are still exported
  - The page copy matches what is exported
  - npm run test passes
- **Depends on:** none
- **Execute:** `TASK-006` (batch 1), branch `fix/export-complete-data`, spec `docs/audit/specs/TASK-006.md`

#### C. Correctness and Bugs

### [BUG-001] Make the new_db_schema flag reachable and read it from the same place in web and extension

- **Type:** Liability
- **Category:** C. Correctness and Bugs
- **Severity:** P1
- **Effort:** M
- **Confidence:** High
- **Evidence:**
  - `teno-web/src/utils/featureFlags.js:15-31`
  - `teno-web/src/FeatureFlagContext.jsx:49-51`
  - `teno-web/src/App.jsx:58`
  - `teno-extension/src/App.jsx:61`
  - `teno-extension/src/App.jsx:94`
  - CLAUDE.md "Fragile areas" states that new_db_schema switches getDb between the per-user and root collections.
- **Problem:** FeatureFlagContext copies only keys that exist in DEFAULT_FEATURE_FLAGS, and new_db_schema is not one of them. The web app can therefore never turn the new schema on, whatever system_config/feature_flags says. The extension reads the same flag from a different document (users/{uid}/settings/flags), so it can use root collections while the web app reads users/{uid}/saved_links.
- **Impact:** The documented switch does not work on the web. If the extension flag is ever set for a user, the extension and the web dashboard show different links for the same account and writes never sync.
- **Fix:** Add new_db_schema: false to DEFAULT_FEATURE_FLAGS so the context merges it. In the extension App replace the users/{uid}/settings/flags listener with a listener on system_config/feature_flags and merge it the same way (reuse featureFlags.js through the lib symlink by moving the pure helpers to teno-web/src/lib/featureFlags.js if needed). Behaviour stays unchanged while the default is false.
- **Acceptance criteria:**
  - DEFAULT_FEATURE_FLAGS contains new_db_schema false
  - A Firestore flags document with new_db_schema true makes the web isNewSchema true
  - The extension reads the global system_config/feature_flags document, not the per-user settings flags
  - With no remote document both apps behave exactly as today
  - npm run lint, test and build pass in teno-web, and lint and build pass in teno-extension
- **Depends on:** none
- **Execute:** `TASK-007` (batch 1), branch `fix/new-db-schema-flag`, spec `docs/audit/specs/TASK-007.md`

### [BUG-002] Hide the share button on links, cart and reminders until their items can be shared

- **Type:** Liability
- **Category:** C. Correctness and Bugs
- **Severity:** P1
- **Effort:** S
- **Confidence:** High
- **Evidence:**
  - `teno-web/src/components/Reminders.jsx:63`
  - `teno-web/src/lib/db.js:221`
  - `teno-web/src/lib/db.js:159`
  - Command: git grep -nE "addSharedReminder|addSharedCartItem|subscribeSharedReminders|subscribeSharedCartItems" -- teno-web/src teno-extension/src returns only the definitions in db.js (no callers).
  - `teno-web/src/lib/db.js:89`
  - `teno-web/src/components/PromptsTab.jsx:116`
  - `teno-web/src/components/Reminders.jsx:247`
- **Problem:** Share buttons on links, cart and reminders create a label document and open ShareModal, but items in those sections are always written to the private users/{uid}/... paths with no labelId or memberUids. The shared helpers (addSharedReminder, addSharedCartItem, subscribeShared*) have no callers. Only prompts copy the label members onto items. Links would need the new schema flag, which cannot be turned on (BUG-001).
- **Impact:** An owner shares a reminders or cart label, a collaborator accepts the invite and sees nothing. The owner believes the content is shared and it is not.
- **Fix:** As a stopgap, render the share button only for the prompts section: remove the share control in Reminders.jsx and in LinkStorer.jsx (links and cart) behind a constant SHARING_SECTIONS = ["prompts"] in teno-web/src/lib/sharing.js. The full implementation is the owner-blocked task BUG-003.
- **Acceptance criteria:**
  - No share button renders on the links, cart or reminders sections
  - The share button on prompts still works
  - The constant SHARING_SECTIONS is the only place that lists sharable sections
  - npm run lint, test and build pass in teno-web
- **Depends on:** none
- **Execute:** `TASK-008` (batch 1), branch `fix/hide-unsupported-sharing`, spec `docs/audit/specs/TASK-008.md`

### [BUG-003] Write shared reminders and cart items to the root collections when their label is shared

- **Type:** Improvement
- **Category:** C. Correctness and Bugs
- **Severity:** P1
- **Effort:** L
- **Confidence:** High
- **Evidence:**
  - `teno-web/src/lib/db.js:159`
  - `teno-web/src/lib/db.js:221`
  - `teno-web/src/components/Reminders.jsx:63`
  - Command: git grep for addSharedReminder and addSharedCartItem shows no callers.
- **Problem:** The data layer has the helpers for shared cart items and reminders, but no component calls them, and the lists only subscribe to private paths.
- **Impact:** Sharing is limited to prompts. If the product still wants shared reminders, cart and links, the feature has to be finished.
- **Fix:** This task stays whole and is not runnable until the owner decides (OQ-2, OQ-5). When it is decided, split it into three tasks of at most one day each: (a) reminders, (b) cart items, (c) links with the flag and the data migration. Each part writes items with addShared* when the label is shared, subscribe to both paths and merge, and re-enable the share buttons removed by BUG-002. Links additionally need the new_db_schema flag on and a data migration.
- **Acceptance criteria:**
  - An item added under a shared label carries labelId and the label memberUids
  - A collaborator sees the item without reloading
  - Viewers cannot add or delete
  - BUG-002 gating is removed for the sections that work
- **Depends on:** BUG-001, BUG-002
- **Execute:** not runnable. Blocked on a product decision (finish or remove shared reminders, cart and links) and on the schema migration. See OQ-2 and OQ-5.

#### I. Dependencies and Supply Chain

### [DEP-001] Fix the high-severity npm audit findings in both apps

- **Type:** Liability
- **Category:** I. Dependencies and Supply Chain
- **Severity:** P1
- **Effort:** S
- **Confidence:** Medium
- **Evidence:**
  - Command: cd teno-web && npm audit -> 11 vulnerabilities (7 moderate, 4 high), exit 1. High: firebase, @firebase/firestore, @firebase/firestore-compat, @grpc/grpc-js (<=1.13.5). Moderate: glob, minimatch, semver, uuid, gaxios, google-gax, rimraf.
  - Command: cd teno-extension && npm audit -> 5 vulnerabilities (1 low, 4 high), exit 1. High: firebase, @firebase/firestore, @firebase/firestore-compat, @grpc/grpc-js.
  - Command: npm outdated shows firebase 13.4.0 -> 13.5.1 and firebase-admin 14.4.0 -> 14.7.0 (fix available per npm audit).
  - `teno-web/package.json:22`
- **Problem:** npm audit fails in both apps with high-severity advisories that npm says are fixed by updating firebase (and firebase-admin for the server functions). The advisory on @grpc/grpc-js concerns error messages sent to clients by server handlers.
- **Impact:** The serverless API runs firebase-admin on Node, which pulls the vulnerable grpc and google-gax chain. The browser bundle does not use grpc-js, so the exposure there is lower. CI does not run an audit, so this stayed unnoticed.
- **Fix:** Update firebase to 13.5.1 in both apps and firebase-admin to 14.7.0, run npm audit fix for the moderate transitive items, rerun lint, test and build, and commit both lockfiles.
- **Acceptance criteria:**
  - npm audit reports no high or critical findings in teno-web and teno-extension
  - npm run lint, test and build pass in teno-web, lint and build pass in teno-extension
  - Only dependency and lockfile changes are in the diff
- **Depends on:** none
- **Execute:** `TASK-011` (batch 2), branch `chore/audit-fix-deps`, spec `docs/audit/specs/TASK-011.md`

#### J. Build, CI/CD, and Deploy

### [CI-001] Run the Firestore rules tests in CI and declare firebase-tools as a dev dependency

- **Type:** Liability
- **Category:** J. Build, CI/CD, and Deploy
- **Severity:** P1
- **Effort:** M
- **Confidence:** High
- **Evidence:**
  - `teno-web/package.json:12`
  - `teno-web/package.json:29`
  - `.github/workflows/ci.yml:49`
  - `teno-web/vite.config.js:35`
  - Command: which firebase java returned /opt/homebrew/bin/firebase and /opt/homebrew/bin/java (global tools); package.json has no firebase-tools entry.
- **Problem:** The 83 rules tests are excluded from npm run test and need the firebase CLI and Java, which are neither declared nor installed in CI. The Firestore rules are the only access control of the app and the last four rules commits changed them.
- **Impact:** A rules change can break or open access and still pass CI. Contributors without the global CLI cannot run test:rules.
- **Fix:** Add firebase-tools to devDependencies of teno-web, make the test:rules script use the local binary, and add a CI job (setup-java temurin 21) that runs npm run test:rules in teno-web.
- **Acceptance criteria:**
  - firebase-tools is in teno-web devDependencies and the lockfile
  - npm run test:rules works on a machine with only Java installed
  - ci.yml has a rules job that runs it and fails on test failure
  - The existing lint, test and build steps are unchanged
- **Depends on:** none
- **Execute:** `TASK-015` (batch 3), branch `chore/ci-rules-tests`, spec `docs/audit/specs/TASK-015.md`

### [CI-005] Commit a Manifest V3 manifest so the extension build can be loaded in Chrome

- **Type:** Liability
- **Category:** J. Build, CI/CD, and Deploy
- **Severity:** P1
- **Effort:** M
- **Confidence:** Medium
- **Evidence:**
  - Command: ls teno-extension/public shows only dollar-white.svg; git log --all -- "*manifest.json" shows only .agents/blueprints/manifest.json.
  - `README.md:20`
  - `teno-extension/src/components/LinkStorer.jsx:105`
  - `teno-extension/src/components/LinkStorer.jsx:237`
  - CLAUDE.md notes the README mentions an extension manifest.json that is not in the repo.
- **Problem:** npm run build in teno-extension produces dist/index.html and assets but no manifest.json, so dist cannot be loaded as an unpacked extension or packaged. The code uses chrome.tabs, chrome.windows and chrome.storage.local and reads a pendingWebsiteAdd key from a background script that is not in the repo.
- **Impact:** The extension cannot be rebuilt from the repository by anyone but the owner, and the background script behaviour is undocumented.
- **Fix:** The permissions can be derived from the code (storage, tabs), but the background script that writes pendingWebsiteAdd is missing and only the owner knows what it does. Provide it or confirm it is intentionally absent, then commit manifest.json (and the script) under teno-extension/public.
- **Acceptance criteria:**
  - teno-extension/dist/manifest.json exists after the build and is valid MV3 JSON
  - The README load steps work from a clean checkout
- **Depends on:** none
- **Execute:** not runnable. The background script and its permissions are missing from the repository. See OQ-6.

#### R. Legal and Licensing

### [LEGAL-001] Collect real terms consent at sign-up instead of writing agreed_to_terms true

- **Type:** Liability
- **Category:** R. Legal and Licensing
- **Severity:** P1
- **Effort:** M
- **Confidence:** High
- **Evidence:**
  - `teno-web/src/pages/LoginPage.jsx:115`
  - Command: git grep -niE "terms|privacy|consent" -- teno-web/src/pages/LoginPage.jsx returns no match, so the sign-up form has no consent control or legal links.
  - `teno-web/src/components/TermsAgreementModal.jsx:53`
  - `teno-web/src/api/user.js:83`
- **Problem:** Registration stores agreed_to_terms: true without showing the terms or asking the user. The only real consent control is the modal shown to users who have the field set to false. No version or time of consent is stored.
- **Impact:** Consent records for every account created through sign-up are invalid, which weakens the DPDP and GDPR position, and the user never sees the terms before the account exists.
- **Fix:** Add a required checkbox with links to /terms, /terms-and-conditions and /privacy to the register form, block submit until checked, and store agreed_to_terms true, termsAcceptedAt (ISO string) and termsVersion (constant in teno-web/src/lib/legal.js). Make acceptTermsAndConditions and TermsAgreementModal write the same three fields.
- **Acceptance criteria:**
  - The register form has a required unchecked consent checkbox with the three links
  - Submitting without the checkbox shows an error and creates no account
  - The new user document has agreed_to_terms, termsAcceptedAt and termsVersion
  - The modal path writes the same fields
  - npm run lint, test and build pass
- **Depends on:** BUG-008
- **Execute:** `TASK-024` (batch 5), branch `fix/signup-terms-consent`, spec `docs/audit/specs/TASK-024.md`

### [LEGAL-002] Fill the legal placeholders that are shown to users

- **Type:** Liability
- **Category:** R. Legal and Licensing
- **Severity:** P1
- **Effort:** S
- **Confidence:** High
- **Evidence:**
  - `teno-web/src/pages/DPDPPage.jsx:83`
  - `teno-web/src/pages/DPDPPage.jsx:85`
  - `teno-web/src/pages/PrivacyPage.jsx:47`
  - `teno-web/src/pages/TermsAndConditionsPage.jsx:27`
  - `teno-web/src/pages/SettingsPage.jsx:359`
- **Problem:** Five placeholders in live pages: grievance officer name, designation and email, privacy contact email, governing-law jurisdiction and a support mailto link with a TODO as its address.
- **Impact:** The published Privacy, DPDP and Terms pages lack the contact and jurisdiction details they are required to give. The support link opens a mail client addressed to a TODO string.
- **Fix:** Needs the real values from the owner. Then move them into teno-web/src/lib/legal.js (one config object) and render them from there.
- **Acceptance criteria:**
  - No page contains the text TODO
  - The grievance officer, contact email, jurisdiction and support email come from lib/legal.js
  - The support link is a valid mailto address
- **Depends on:** none
- **Execute:** not runnable. Needs legal facts (names, emails, jurisdiction) that only the owner can supply. See OQ-3.

## P2: plan soon (35)

#### A. Security

### [SEC-007] Refuse to open saved URLs that are not http or https

- **Type:** Liability
- **Category:** A. Security
- **Severity:** P2
- **Effort:** M
- **Confidence:** Medium
- **Evidence:**
  - `teno-web/src/components/LinkStorer.jsx:289`
  - `teno-extension/src/components/LinkStorer.jsx:239`
  - `teno-web/src/components/Terminal.jsx:306`
  - `firestore.rules:129-131`
- **Problem:** The add and edit forms prefix https:// when the scheme is not http(s), but nothing checks the URL when it is opened, and the rules accept any string for url. A collaborator who writes to a shared links document with the Firebase SDK can store a javascript: URL. The web LinkStorer opens link.url with window.open and no noopener feature.
- **Impact:** Opening a poisoned link in a shared label can run script in the app origin (session data and Firebase tokens are in that origin). The extension is protected by Chrome blocking javascript: in tabs.create, but the web dashboard is not.
- **Fix:** Add teno-web/src/lib/url.js with isSafeHttpUrl(value). Guard every open site (web and extension LinkStorer handleOpen, both Terminal open commands) and pass noopener,noreferrer to window.open. Rules-side validation is done in DB-001.
- **Acceptance criteria:**
  - isSafeHttpUrl is true only for absolute http and https URLs
  - handleOpen and the Terminal open command do nothing for javascript:, data: and vbscript: URLs
  - window.open is called with noopener,noreferrer
  - npm run lint, test and build pass in teno-web and lint and build pass in teno-extension
- **Depends on:** none
- **Execute:** `TASK-012` (batch 2), branch `fix/safe-open-urls`, spec `docs/audit/specs/TASK-012.md`

### [SEC-008] Add security headers and a Content-Security-Policy (report-only first) to both Vercel configs

- **Type:** Improvement
- **Category:** A. Security
- **Severity:** P2
- **Effort:** M
- **Confidence:** High
- **Evidence:**
  - `teno-web/vercel.json:2`
  - `teno-extension/vercel.json:2`
  - `teno-web/src/index.css:1`
  - `teno-web/src/components/LinkStorer.jsx:795`
- **Problem:** Neither vercel.json sets any response header: no CSP, X-Content-Type-Options, Referrer-Policy, frame protection, Permissions-Policy or HSTS. The app loads fonts from Google and icons from icon.horse and talks to Firebase hosts, so a policy needs a known allowlist.
- **Impact:** No defence in depth against XSS (see SEC-007), clickjacking of the delete-account and share screens, or MIME sniffing.
- **Fix:** Add a headers block to teno-web/vercel.json and teno-extension/vercel.json. Ship the CSP as Content-Security-Policy-Report-Only first so nothing breaks, then enforce after checking a preview deploy. Allow: self; style-src self unsafe-inline https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src self data: https://icon.horse; connect-src self https://*.googleapis.com https://*.firebaseio.com wss://*.firebaseio.com; frame-src https://*.firebaseapp.com; frame-ancestors none; base-uri self; object-src none.
- **Acceptance criteria:**
  - Both vercel.json files send X-Content-Type-Options nosniff, Referrer-Policy strict-origin-when-cross-origin, X-Frame-Options DENY and a Permissions-Policy
  - The CSP header is present as Report-Only with the allowlist above
  - Both files still parse as JSON and keep their rewrites
- **Depends on:** none
- **Execute:** `TASK-013` (batch 2), branch `chore/vercel-security-headers`, spec `docs/audit/specs/TASK-013.md`

### [SEC-009] Ignore service account files and the migration credentials folder

- **Type:** Liability
- **Category:** A. Security
- **Severity:** P2
- **Effort:** S
- **Confidence:** High
- **Evidence:**
  - `.gitignore:15`
  - `migrations/data/001_migrate_to_unified_schema.js:5`
  - `migrations/docs/ROLLOUT_PLAN.md:18`
  - Command: test -e scripts/migration/service-account.json -> absent on the audited checkout. git check-ignore -v scripts/migration/service-account.json -> not ignored.
- **Problem:** The migration script and the rollout plan tell the operator to place a Firebase service account key at scripts/migration/service-account.json, but .gitignore has no pattern for it (only .claude/settings.json denies reads of it).
- **Impact:** One git add -A after running the migration would commit a key that grants full admin access to the production Firestore and Auth.
- **Fix:** Add service-account*.json, *-adminsdk-*.json, scripts/migration/ and *.pem to the root .gitignore, and add a test in the existing rule-test style.
- **Acceptance criteria:**
  - git check-ignore reports scripts/migration/service-account.json, serviceAccountKey.json style names and teno-adminsdk-x.json as ignored
  - The test passes
  - No tracked file is affected
- **Depends on:** none
- **Execute:** `TASK-016` (batch 3), branch `chore/ignore-service-accounts`, spec `docs/audit/specs/TASK-016.md`

### [SEC-010] Require a fresh sign-in and a non-revoked token for account deletion

- **Type:** Liability
- **Category:** A. Security
- **Severity:** P2
- **Effort:** M
- **Confidence:** High
- **Evidence:**
  - `teno-web/api/delete-account.js:27`
  - `teno-web/src/api/user.js:8`
  - `teno-web/src/pages/SettingsPage.jsx:179`
- **Problem:** delete-account only checks that the bearer token is valid. It does not pass checkRevoked, does not check auth_time, and the client only forces a token refresh (which does not re-authenticate). The only confirmation is typing DELETE.
- **Impact:** A stolen or long-lived session in a browser left open can delete the account and all data irreversibly.
- **Fix:** Server: verifyIdToken(idToken, true) and reject with 401 {error: "recent-login-required"} when auth_time is older than 5 minutes. Client: ask for the current password in the danger zone and reauthenticate with EmailAuthProvider before calling the API.
- **Acceptance criteria:**
  - A token whose auth_time is older than 300 seconds gets 401 recent-login-required
  - A revoked token gets 401
  - The settings page asks for the password and a wrong password blocks deletion
  - npm run lint, test and build pass
- **Depends on:** DATA-002
- **Execute:** `TASK-044` (batch 9), branch `fix/delete-account-reauth`, spec `docs/audit/specs/TASK-044.md`

### [SEC-011] Limit failed invite-token attempts per user on /api/joinLabel

- **Type:** Improvement
- **Category:** A. Security
- **Severity:** P2
- **Effort:** M
- **Confidence:** High
- **Evidence:**
  - `teno-web/api/joinLabel.js:61`
  - `teno-web/api/joinLabel.js:33`
  - Command: git grep -niE "rate|throttle|429" -- teno-web/api teno-web/vercel.json returns no match.
- **Problem:** No endpoint limits requests. joinLabel answers 404 for a wrong token as fast as the caller can send, and any signed-up account can call it.
- **Impact:** Token guessing (see SEC-005) and cost abuse (each call runs a Firestore query) are unbounded.
- **Fix:** Add api/_lib/rateLimit.js with a Firestore-backed counter (document rate_limits/{uid}_{bucket}, transaction, Admin SDK only; rules already deny it). In joinLabel, count a failed lookup and answer 429 after 10 failures in 15 minutes.
- **Acceptance criteria:**
  - The 11th failed lookup in 15 minutes returns 429 with a Retry-After header
  - A successful join does not count
  - The counter document is not readable or writable by clients (rules default deny)
  - npm run test passes
- **Depends on:** ARCH-003, API-001
- **Execute:** `TASK-049` (batch 10), branch `feat/join-label-rate-limit`, spec `docs/audit/specs/TASK-049.md`

#### B. Data and Privacy

### [BUG-005] Stop overwriting createdAt with sort positions; use a separate sortKey (web)

- **Type:** Liability
- **Category:** B. Data and Privacy
- **Severity:** P2
- **Effort:** M
- **Confidence:** High
- **Evidence:**
  - `teno-web/src/components/LinkStorer.jsx:316`
  - `teno-web/src/components/LinkStorer.jsx:441`
  - `teno-web/src/components/LinkStorer.jsx:485`
  - `teno-web/src/components/LinkStorer.jsx:521`
- **Problem:** createdAt doubles as the manual order key. Unstarring sets it to the epoch, move up and down swap it between neighbours, and reorder writes ISO strings into it. The original creation time is lost on the first reorder, and a Firestore Timestamp becomes a string.
- **Impact:** Creation dates cannot be shown or trusted, and the mixed Timestamp and string values are why every sort function needs a normaliser.
- **Fix:** Add teno-web/src/lib/linkOrder.js with getSortKey(link) (numeric sortKey when present, else the old createdAt in ms). Write sortKey (a number) instead of createdAt in unstar, move up, move down and reorder, and sort with getSortKey. The extension follows in BUG-006.
- **Acceptance criteria:**
  - No call in LinkStorer writes createdAt
  - Unstar puts the link first in its label group
  - Move up and down and drag reorder keep the same visual behaviour
  - Links without sortKey sort exactly as before
- **Depends on:** none
- **Execute:** `TASK-017` (batch 3), branch `fix/link-sort-key`, spec `docs/audit/specs/TASK-017.md`

#### C. Correctness and Bugs

### [BUG-004] Unsubscribe the user-profile listener when the user changes or signs out

- **Type:** Liability
- **Category:** C. Correctness and Bugs
- **Severity:** P2
- **Effort:** S
- **Confidence:** High
- **Evidence:**
  - `teno-web/src/App.jsx:99`
  - `teno-web/src/App.jsx:115`
  - `teno-web/src/App.jsx:124`
- **Problem:** The onAuthStateChanged callback returns unsubProfile, but Firebase ignores the callback return value, so the users/{uid} snapshot listener is never removed. Every sign-in adds another listener and the old ones keep writing teno_session into localStorage.
- **Impact:** After sign-out and sign-in as another user, a stale listener for the first user can still write that user's profile (name, email, preferences) into localStorage and into userProfile state. It also leaks listeners and reads.
- **Fix:** Hold the unsubscribe function in a variable of the effect, call it before subscribing again and on sign-out, and in the effect cleanup.
- **Acceptance criteria:**
  - A second sign-in unsubscribes the first profile listener
  - Sign-out unsubscribes it
  - Unmounting App unsubscribes it
- **Depends on:** none
- **Execute:** `TASK-018` (batch 3), branch `fix/profile-listener-leak`, spec `docs/audit/specs/TASK-018.md`

### [BUG-006] Use sortKey in the extension LinkStorer and align the favorite timestamp type

- **Type:** Inconsistency
- **Category:** C. Correctness and Bugs
- **Severity:** P2
- **Effort:** S
- **Confidence:** High
- **Evidence:**
  - `teno-extension/src/components/LinkStorer.jsx:382`
  - `teno-extension/src/components/LinkStorer.jsx:487`
  - `teno-extension/src/components/LinkStorer.jsx:257`
  - `teno-web/src/components/LinkStorer.jsx:308`
- **Problem:** The extension has the same createdAt overwrite as the web app, and it stamps favoritedAt with serverTimestamp while the web app writes an ISO string.
- **Impact:** The same link can carry a Timestamp or a string in the same field depending on which client touched it last.
- **Fix:** After BUG-005 apply the same sortKey change in teno-extension LinkStorer through the shared lib/linkOrder.js. The favoritedAt type is aligned to serverTimestamp in the web by INC-003 (the sort helpers already accept both).
- **Acceptance criteria:**
  - No createdAt write remains in the extension LinkStorer
  - Extension lint and build pass
  - Web tests pass
- **Depends on:** BUG-005
- **Execute:** `TASK-020` (batch 4), branch `fix/extension-link-sort-key`, spec `docs/audit/specs/TASK-020.md`

### [BUG-007] Record link clicks for cart items on the right path

- **Type:** Liability
- **Category:** C. Correctness and Bugs
- **Severity:** P2
- **Effort:** S
- **Confidence:** High
- **Evidence:**
  - `teno-web/src/App.jsx:219`
  - `teno-web/src/App.jsx:223`
  - `teno-web/src/pages/DashboardPage.jsx:48`
  - `teno-web/src/lib/db.js:532`
- **Problem:** recordLinkOpen ignores collectionName and always calls updateLink, so a click on a cart item updates a document in the links collection with the cart item id. That document does not exist, updateDoc rejects, and the error is only logged.
- **Impact:** Click counts for cart items are never stored (Settings stats read clickCount from cartItems) and every cart click logs an error.
- **Fix:** Call dbApi.updateEntry(collectionName, link.id, ...) in both Apps.
- **Acceptance criteria:**
  - Opening a cart item updates users/{uid}/cart_items/{id} clickCount
  - Opening a link still updates the link
  - No error is logged for cart clicks
- **Depends on:** none
- **Execute:** `TASK-021` (batch 4), branch `fix/cart-click-count-path`, spec `docs/audit/specs/TASK-021.md`

### [BUG-008] Create the user profile safely so accepting the terms cannot fail on a missing document

- **Type:** Liability
- **Category:** C. Correctness and Bugs
- **Severity:** P2
- **Effort:** S
- **Confidence:** High
- **Evidence:**
  - `teno-web/src/api/user.js:82`
  - `teno-web/src/components/TermsAgreementModal.jsx:18`
  - `teno-web/src/App.jsx:109`
  - `teno-web/src/pages/LoginPage.jsx:110`
- **Problem:** Sign-up creates the Auth user, then updates the profile, then writes users/{uid}. If the last write fails the account exists with no document; App then treats the profile as agreed_to_terms false, and the modal calls updateDoc, which fails on a missing document. The user is stuck behind an unclosable modal.
- **Impact:** A failed or interrupted sign-up leaves an account that cannot get past the terms modal.
- **Fix:** Use setDoc(ref, fields, { merge: true }) in TermsAgreementModal and acceptTermsAndConditions so they create the document when it is missing, and write uid, email and name in that call.
- **Acceptance criteria:**
  - Accepting the terms for a user without a profile document creates it
  - Accepting for an existing profile keeps other fields
  - The modal shows an error text when the write fails
- **Depends on:** none
- **Execute:** `TASK-022` (batch 4), branch `fix/terms-accept-missing-profile`, spec `docs/audit/specs/TASK-022.md`

### [BUG-009] Remove the extension migrateExistingData that queries whole root collections at every login

- **Type:** Liability
- **Category:** C. Correctness and Bugs
- **Severity:** P2
- **Effort:** S
- **Confidence:** High
- **Evidence:**
  - `teno-extension/src/App.jsx:179`
  - `teno-extension/src/App.jsx:184`
  - `teno-extension/src/App.jsx:78`
  - `firestore.rules:139`
- **Problem:** On every sign-in the extension reads the entire root saved_links, cart_items and reminders collections without a filter. Firestore rules are not filters, so these reads are rejected (saved_links has no rule at all), the error is logged and the work repeats on every login.
- **Impact:** One failed round trip per collection per login, console noise, and the sync code reads like a data migration that never worked.
- **Fix:** Delete migrateExistingData and its call, and the unused imports (getDocs, writeBatch, query, collection) if nothing else uses them.
- **Acceptance criteria:**
  - No query without a user filter remains in the extension App
  - No permission-denied error on sign-in
  - Extension lint and build pass
- **Depends on:** none
- **Execute:** `TASK-025` (batch 5), branch `fix/extension-remove-legacy-migration`, spec `docs/audit/specs/TASK-025.md`

### [BUG-010] Do not send labelId and memberUids when updating an existing prompt

- **Type:** Liability
- **Category:** C. Correctness and Bugs
- **Severity:** P2
- **Effort:** S
- **Confidence:** Medium
- **Evidence:**
  - `teno-web/src/components/PromptsTab.jsx:116`
  - `teno-web/src/components/PromptsTab.jsx:121`
  - `firestore.rules:87`
- **Problem:** handleSavePrompt builds one payload for create and update. On update it includes labelId and memberUids from the parent label found by the label name typed in the form. The rules forbid changing labelId and memberUids on an existing item, so editing a prompt and typing a different shared label name fails, and a stale local memberUids list can differ in order from the stored one.
- **Impact:** Saving fails with a generic "Failed to save prompt" toast for prompts that were moved to or edited under another label.
- **Fix:** Add labelId and memberUids to the payload only when creating (no data.id). On update send only title, content, label, versions and currentVersionId.
- **Acceptance criteria:**
  - An update call payload has no labelId or memberUids
  - A create call under a shared label keeps both
  - Existing PromptsTab tests pass
- **Depends on:** none
- **Execute:** `TASK-023` (batch 4), branch `fix/prompt-update-payload`, spec `docs/audit/specs/TASK-023.md`

### [BUG-011] Make prompt version writes atomic and bounded

- **Type:** Liability
- **Category:** C. Correctness and Bugs
- **Severity:** P2
- **Effort:** M
- **Confidence:** High
- **Evidence:**
  - `teno-web/src/lib/db.js:309`
  - `teno-web/src/lib/db.js:319`
  - `teno-web/src/lib/db.js:328`
- **Problem:** addPromptVersion builds the new array from versions the caller read earlier and writes the whole array. Two collaborators saving at once overwrite each other, and a stale tab drops versions. Every version holds its full text inside the one prompt document, which is limited to 1 MiB, and nothing caps the count.
- **Impact:** Prompt history is lost in shared labels, and a long-lived prompt eventually cannot be saved.
- **Fix:** Read the current document inside runTransaction, append the new version, and refuse to add past 200 versions with a clear error. Do the same for restore. The rules side is DB-002.
- **Acceptance criteria:**
  - Two concurrent addPromptVersion calls produce both versions
  - The 201st version is refused with an error message
  - restorePromptVersion reads versions from the stored document
- **Depends on:** none
- **Execute:** `TASK-026` (batch 5), branch `fix/prompt-versions-transaction`, spec `docs/audit/specs/TASK-026.md`

#### D. Error Handling and Resilience

### [ERR-001] Add an error boundary so a render error does not blank the whole app

- **Type:** Improvement
- **Category:** D. Error Handling and Resilience
- **Severity:** P2
- **Effort:** S
- **Confidence:** High
- **Evidence:**
  - Command: git grep -nE "ErrorBoundary|componentDidCatch|getDerivedStateFromError" -- teno-web/src teno-extension/src returns no match.
  - `teno-web/src/main.jsx:14`
  - `teno-extension/src/main.jsx:8`
- **Problem:** There is no error boundary. An exception while rendering any component unmounts the whole React tree.
- **Impact:** One bad document (for example a null where a string is expected) shows a blank page to the user, in the popup as well.
- **Fix:** Add teno-web/src/components/ErrorBoundary.jsx (class component with fallback text and a reload button) and wrap App in both main.jsx files.
- **Acceptance criteria:**
  - A child that throws renders the fallback instead of an empty page
  - The fallback has a reload button
  - Both apps wrap App
- **Depends on:** none
- **Execute:** `TASK-027` (batch 5), branch `feat/error-boundary`, spec `docs/audit/specs/TASK-027.md`

### [ERR-002] Handle failures when adding links and reminders and when the share modal saves

- **Type:** Liability
- **Category:** D. Error Handling and Resilience
- **Severity:** P2
- **Effort:** M
- **Confidence:** High
- **Evidence:**
  - `teno-web/src/components/LinkStorer.jsx:254`
  - `teno-web/src/components/Reminders.jsx:63`
  - `teno-web/src/components/ShareModal.jsx:187`
  - `teno-web/src/components/ShareModal.jsx:206`
  - `teno-web/src/components/PromptsTab.jsx:147`
- **Problem:** handleSubmit in LinkStorer and Reminders awaits the write with no try/catch, so a permission or network error is an unhandled rejection, isSubmitting stays true, and the form stays disabled. ShareModal toggle and role changes and the prompt delete only log to the console and show nothing.
- **Impact:** Users see a stuck form or no reaction, with no message. This is the usual state for an offline or denied write.
- **Fix:** Wrap those writes in try/catch/finally, reset isSubmitting in finally, and show a role="alert" message. Use the toast in PromptsTab and an inline message in the others.
- **Acceptance criteria:**
  - A rejected add keeps the typed text, re-enables the button and shows an error
  - A rejected toggle or role change shows an error in the modal
  - A rejected prompt delete shows the toast
- **Depends on:** SEC-001
- **Execute:** `TASK-028` (batch 5), branch `fix/surface-write-errors`, spec `docs/audit/specs/TASK-028.md`

#### E. Inconsistencies

### [ARCH-004] Share the App helper functions that web and extension both copy

- **Type:** Inconsistency
- **Category:** E. Inconsistencies
- **Severity:** P2
- **Effort:** S
- **Confidence:** High
- **Evidence:**
  - `teno-web/src/App.jsx:29`
  - `teno-extension/src/App.jsx:22`
  - `teno-web/src/App.jsx:46`
  - `teno-extension/src/App.jsx:39`
  - Command: diff of teno-web and teno-extension Timer.jsx shows 0 differing lines; typingCaret.js and firebase.js are identical; Terminal.jsx differs in 35 lines.
- **Problem:** toTimestamp, sortLinks, sortCartItems, sortReminders, formatTimerMs and normalizeText exist twice, byte for byte. Timer.jsx, typingCaret.js and firebase.js are also duplicated (not changed here).
- **Impact:** A fix in one app (such as BUG-005) must be repeated by hand in the other and drifts.
- **Fix:** Move the six helpers into teno-web/src/lib/appHelpers.js (shared through the symlink) and import them in both App.jsx files.
- **Acceptance criteria:**
  - Both App.jsx files import the helpers and define none of them
  - Behaviour and tests unchanged
- **Depends on:** BUG-004, BUG-007, BUG-009
- **Execute:** `TASK-029` (batch 6), branch `chore/share-app-helpers`, spec `docs/audit/specs/TASK-029.md`

### [INC-001] Apply the same password policy on sign-up and in the settings page

- **Type:** Inconsistency
- **Category:** E. Inconsistencies
- **Severity:** P2
- **Effort:** S
- **Confidence:** High
- **Evidence:**
  - `teno-web/src/pages/LoginPage.jsx:31-37`
  - `teno-web/src/pages/SettingsPage.jsx:126`
  - Command: git grep -n "isStrongPassword" -- teno-extension/src returns no match; the extension sign-up checks are separate.
- **Problem:** Sign-up demands upper, lower, digit and special character; changing the password in settings accepts any 8 characters.
- **Impact:** A user can replace a strong password with a weak one, and the policy is not enforced by the server either.
- **Fix:** Move isStrongPassword and its message into teno-web/src/lib/password.js and use it in LoginPage and SettingsPage (and the extension pages through the symlink).
- **Acceptance criteria:**
  - One function and one message are used in all three places
  - Changing the password to abcdefgh is rejected
- **Depends on:** LEGAL-001, SEC-010
- **Execute:** `TASK-050` (batch 10), branch `fix/shared-password-policy`, spec `docs/audit/specs/TASK-050.md`

#### F. Architecture and Maintainability

### [ARCH-001] Delete the unmounted shared-label components and the dead status branches

- **Type:** Improvement
- **Category:** F. Architecture and Maintainability
- **Severity:** P2
- **Effort:** S
- **Confidence:** High
- **Evidence:**
  - `teno-web/src/components/SharedLabelsTab.jsx:2`
  - Command: git grep -n SharedLabelsTab -- teno-web/src returns only its own file, so no route or page mounts it.
  - `teno-web/src/components/SharedLabelGroup.jsx:7`
  - `teno-web/src/components/MembersModal.jsx:36`
  - Command: ls teno-web/api shows delete-account.js, joinLabel.js, removeMember.js only (no getUserProfiles).
  - `teno-web/src/pages/JoinSharedLabelPage.jsx:102`
  - Command: npm run test:coverage shows 0% for SharedLabelGroup, SharedLabelsTab, MembersModal and GenerateInvite.
- **Problem:** SharedLabelsTab, SharedLabelGroup, MembersModal and GenerateInvite (about 940 lines) are not reachable from any route. They use the legacy schema, call /api/getUserProfiles which does not exist, and implement a pendingMembers approval flow that joinLabel no longer creates. JoinSharedLabelPage also has a status branch that can never run.
- **Impact:** Dead code with live-looking security flows (the same SEC-001 mistake exists in it) misleads maintainers and audits and keeps old invite generation code around.
- **Fix:** Delete the four component files and the dead branch in JoinSharedLabelPage.
- **Acceptance criteria:**
  - The four files are gone and the build passes
  - No import of them remains
  - JoinSharedLabelPage has no "Access requested" branch
- **Depends on:** none
- **Execute:** `TASK-030` (batch 6), branch `chore/remove-dead-shared-components`, spec `docs/audit/specs/TASK-030.md`

#### G. Performance

### [PERF-001] Stop re-rendering the whole app 25 times a second while the timer runs

- **Type:** Improvement
- **Category:** G. Performance
- **Severity:** P2
- **Effort:** S
- **Confidence:** High
- **Evidence:**
  - `teno-web/src/App.jsx:203`
  - `teno-web/src/App.jsx:419`
  - `teno-web/src/App.jsx:199`
- **Problem:** While a timer runs, App sets timerDisplayMs every 40 ms, which re-renders App and every child, and builds a new timerApi object each time. The display is needed only on the timer tab and in the terminal.
- **Impact:** Continuous CPU and battery use while a timer runs in the background tab or while the user works in other tabs.
- **Fix:** Use a 40 ms interval only while the timer tab or the terminal is visible and a 1000 ms interval otherwise (enough to end a countdown), and memoise timerApi with useMemo.
- **Acceptance criteria:**
  - While running on another tab the interval is 1000 ms
  - On the timer tab or with the terminal open it is 40 ms
  - timerApi is memoised
- **Depends on:** BUG-004, BUG-007, ARCH-004
- **Execute:** `TASK-035` (batch 7), branch `perf/timer-tick-rate`, spec `docs/audit/specs/TASK-035.md`

#### H. Testing

### [TEST-001] Make the coverage gate real: set achievable thresholds and run them in CI

- **Type:** Inconsistency
- **Category:** H. Testing
- **Severity:** P2
- **Effort:** S
- **Confidence:** High
- **Evidence:**
  - `teno-web/vite.config.js:50-55`
  - Command: npm run test:coverage -> statements 39.77%, branches 33.99%, functions 38.15%, lines 41.35%; "ERROR: Coverage for lines (41.35%) does not meet global threshold (100%)", exit 1.
  - `.github/workflows/ci.yml:53`
  - Command: 0% coverage for App.jsx, api/delete-account.js, src/api/user.js, ShareModal, Reminders, LoginPage, SettingsPage, DashboardPage, JoinSharedLabelPage.
- **Problem:** The config demands 100% coverage but the real number is about 41% and CI runs plain npm run test, so the gate is never evaluated. AGENTS-level docs mention 100% as if it holds. The most critical files (auth, deletion, sharing, settings) have no tests at all.
- **Impact:** Nothing stops coverage from falling, and the 100% figure tells contributors the code is covered.
- **Fix:** Set thresholds to the current values rounded down (lines 41, statements 39, functions 38, branches 33), run test:coverage in CI instead of test, and add coverage/ to .gitignore (the folder is created untracked by a coverage run). Raise the numbers as the TEST and fix tasks land.
- **Acceptance criteria:**
  - npm run test:coverage exits 0
  - CI runs test:coverage
  - coverage/ is ignored by git
- **Depends on:** none
- **Execute:** `TASK-031` (batch 6), branch `chore/coverage-gate`, spec `docs/audit/specs/TASK-031.md`

### [TEST-002] Add tests for the settings page: password change and account deletion

- **Type:** Improvement
- **Category:** H. Testing
- **Severity:** P2
- **Effort:** M
- **Confidence:** High
- **Evidence:**
  - Command: npm run test:coverage -> pages/SettingsPage.jsx 0% (586 lines).
  - `teno-web/src/pages/SettingsPage.jsx:111`
  - `teno-web/src/pages/SettingsPage.jsx:178`
- **Problem:** The page that changes passwords, deletes accounts and gates the admin panel has no test.
- **Impact:** Regressions in the destructive flow (SEC-010, DATA-001) would ship unnoticed.
- **Fix:** Add tests that render SettingsPage with mocked auth, user api and theme providers and cover the password and deletion flows.
- **Acceptance criteria:**
  - The test file passes
  - SettingsPage statements coverage is at least 60%
- **Depends on:** none
- **Execute:** `TASK-032` (batch 6), branch `test/settings-page`, spec `docs/audit/specs/TASK-032.md`

#### J. Build, CI/CD, and Deploy

### [CI-003] Add a secret scan and a dependency audit to CI

- **Type:** Improvement
- **Category:** J. Build, CI/CD, and Deploy
- **Severity:** P2
- **Effort:** S
- **Confidence:** High
- **Evidence:**
  - `.github/workflows/ci.yml:15`
  - Command: npm audit exits 1 in both apps (see DEP-001) and nothing in CI runs it. History contains committed Firebase web config (see SEC-002).
- **Problem:** CI runs lint, test and build only. A committed key or a new high advisory is not caught.
- **Impact:** The same leak and the same vulnerabilities can come back unnoticed.
- **Fix:** Add a job that runs gitleaks with a config that allows the already-public Firebase web key pattern in history, and a step that runs npm audit --audit-level=high in both apps.
- **Acceptance criteria:**
  - CI has a gitleaks step and two audit steps
  - The job fails when a private key pattern is added
- **Depends on:** DEP-001
- **Execute:** `TASK-036` (batch 7), branch `ci/secret-scan-and-audit`, spec `docs/audit/specs/TASK-036.md`

#### K. Configuration

### [ARCH-003] Share one Firebase Admin initialiser across the API functions and fail clearly when it is misconfigured

- **Type:** Improvement
- **Category:** K. Configuration
- **Severity:** P2
- **Effort:** M
- **Confidence:** High
- **Evidence:**
  - `teno-web/api/joinLabel.js:11`
  - `teno-web/api/removeMember.js:11`
  - `teno-web/api/delete-account.js:6`
  - `teno-web/api/joinLabel.js:1`
  - `teno-web/package.json:37`
  - `teno-web/api/removeMember.js:20`
  - `teno-web/api/joinLabel.js:88`
- **Problem:** Three functions repeat the same init block. When FIREBASE_SERVICE_ACCOUNT is missing or invalid the error is only logged and every request then fails later with a generic 500. delete-account uses the default firebase-admin import while the others use the modular one. dotenv is a devDependency imported at run time, and CHUNK_SIZE is defined twice.
- **Impact:** A misconfigured deploy gives no clear signal. dotenv works on Vercel only because dev dependencies are installed at build time.
- **Fix:** Create api/_lib/admin.js that validates and parses the variable once, throws a clear error without printing its value, and exports getAdminAuth, getAdminDb and FieldValue. Handlers return 500 {error: "Server misconfigured"} when it throws. Remove dotenv from the handlers and from devDependencies and move CHUNK_SIZE into the helper.
- **Acceptance criteria:**
  - A missing or invalid variable returns 500 Server misconfigured and logs the problem without the value
  - The three handlers import the helper and no longer import dotenv
  - dotenv is no longer used by api code
  - Existing API tests pass
- **Depends on:** none
- **Execute:** `TASK-033` (batch 6), branch `chore/api-shared-admin-init`, spec `docs/audit/specs/TASK-033.md`

### [CFG-001] Fail early with a clear message when the Firebase client config is missing

- **Type:** Improvement
- **Category:** K. Configuration
- **Severity:** P2
- **Effort:** S
- **Confidence:** High
- **Evidence:**
  - `teno-web/src/firebase.js:5-13`
  - `teno-extension/src/firebase.js:5-13`
  - `teno-web/.env.example:1`
- **Problem:** firebase.js initialises the app from import.meta.env values with no check. A missing variable produces auth/invalid-api-key or a blank page at run time. Both firebase.js files are byte-identical copies.
- **Impact:** A new contributor or a misconfigured preview deploy gets an obscure error.
- **Fix:** Add teno-web/src/lib/firebaseConfig.js with requireFirebaseConfig(env) that lists the missing required names (apiKey, authDomain, projectId, appId) and throws one clear error. Use it in both firebase.js files.
- **Acceptance criteria:**
  - A missing VITE_FIREBASE_API_KEY throws an error naming it
  - No value is printed in the error
  - Both apps build
- **Depends on:** none
- **Execute:** `TASK-037` (batch 7), branch `fix/firebase-config-check`, spec `docs/audit/specs/TASK-037.md`

### [CFG-002] Document and script how the admin custom claim is granted

- **Type:** Inconsistency
- **Category:** K. Configuration
- **Severity:** P2
- **Effort:** S
- **Confidence:** High
- **Evidence:**
  - `teno-web/src/pages/SettingsPage.jsx:51`
  - `firestore.rules:26`
  - Command: git grep -n "setCustomUserClaims" -- . returns no match outside vendored skills, so no script grants the claim.
- **Problem:** The admin panel is shown to the user whose uid equals VITE_ADMIN_UID (a client bundle value), but the rules allow feature flag writes only for tokens with the admin custom claim. Nothing in the repo sets that claim.
- **Impact:** The toggles show but their writes fail with permission-denied, and the failure is only logged (FeatureFlagContext.setFlag).
- **Fix:** Add scripts/set-admin-claim.js (Admin SDK, reads FIREBASE_SERVICE_ACCOUNT from the environment, takes a uid, supports --dry-run, never run by the audit) and a short section in README. Show an error message in the admin panel when setFlag fails.
- **Acceptance criteria:**
  - The script sets {admin: true} for a uid and supports --dry-run
  - README explains the one-time grant and token refresh
  - The admin panel shows an error when a flag write is denied
- **Depends on:** none
- **Execute:** `TASK-038` (batch 7), branch `feat/admin-claim-script`, spec `docs/audit/specs/TASK-038.md`

#### L. Observability

### [OBS-001] Add a health endpoint and structured JSON logs with a request id to the API

- **Type:** Improvement
- **Category:** L. Observability
- **Severity:** P2
- **Effort:** M
- **Confidence:** High
- **Evidence:**
  - Command: ls teno-web/api shows no health endpoint.
  - `teno-web/api/joinLabel.js:138`
  - `teno-web/api/delete-account.js:74`
  - Command: git grep -nE "Sentry|logger|requestId|x-request-id" -- teno-web returns no match.
- **Problem:** API errors are free-text console.error lines with no request id, no uid and no endpoint name. There is no health check and no error tracking in the client.
- **Impact:** A user report ("my account deletion failed") cannot be traced to a log line, and an outage is noticed only when someone complains.
- **Fix:** Add api/health.js returning {status:"ok"} and api/_lib/log.js that writes one JSON line per event with level, event, requestId (x-vercel-id or a random id), uid and message. Use it in the three handlers and return the request id in error responses as requestId.
- **Acceptance criteria:**
  - GET /api/health returns 200 {status: "ok"}
  - Handler errors are logged as one JSON line with requestId and uid
  - Error responses include requestId
- **Depends on:** ARCH-003, DATA-002, API-001, SEC-010, SEC-011
- **Execute:** `TASK-054` (batch 11), branch `feat/api-health-and-logs`, spec `docs/audit/specs/TASK-054.md`

#### M. Frontend, UX, and Accessibility

### [UX-001] Label the login and sign-up fields and add autocomplete attributes

- **Type:** Improvement
- **Category:** M. Frontend, UX, and Accessibility
- **Severity:** P2
- **Effort:** S
- **Confidence:** High
- **Evidence:**
  - `teno-web/src/pages/LoginPage.jsx:174`
  - Command: git grep -nE "<label|htmlFor|aria-label|autoComplete" -- teno-web/src/pages/LoginPage.jsx returns no match.
  - `teno-web/src/pages/LoginPage.jsx:75`
- **Problem:** The five inputs on the login page have only placeholders: no label, aria-label or autocomplete attribute. The password reset message claims the link is valid for 5 minutes, which is a project console setting not defined in the repo.
- **Impact:** Screen readers announce unnamed fields, and password managers do not fill or offer to save reliably.
- **Fix:** Add aria-label to every input and autoComplete (name, username/email, current-password, new-password). Remove the hard-coded validity claim or make it generic.
- **Acceptance criteria:**
  - Every input on the login page has an accessible name
  - Sign-in uses current-password and register uses new-password
  - No claim of "5 minutes" remains
- **Depends on:** LEGAL-001
- **Execute:** `TASK-040` (batch 8), branch `fix/login-form-a11y`, spec `docs/audit/specs/TASK-040.md`

### [UX-002] Give the modals dialog semantics, Escape to close and focus handling

- **Type:** Improvement
- **Category:** M. Frontend, UX, and Accessibility
- **Severity:** P2
- **Effort:** M
- **Confidence:** High
- **Evidence:**
  - Command: git grep -nE "role=\"dialog\"|aria-modal" -- teno-web/src returns only PromptEditorModal.jsx:241-242.
  - `teno-web/src/components/ShareModal.jsx:284`
  - `teno-web/src/components/ConfirmModal.jsx:15`
  - `teno-web/src/components/TermsAgreementModal.jsx:30`
- **Problem:** ShareModal, ConfirmModal and TermsAgreementModal have no role dialog, no aria-modal, no accessible name, no Escape handling and do not move or restore focus.
- **Impact:** Keyboard and screen reader users cannot use or leave the dialogs reliably.
- **Fix:** Add teno-web/src/lib/useDialog.js (Escape handler, focus the dialog on open, restore focus on close) and apply role, aria-modal and aria-labelledby in the three modals. TermsAgreementModal does not close on Escape because consent is mandatory.
- **Acceptance criteria:**
  - The three modals expose role dialog with an accessible name
  - Escape closes ShareModal and ConfirmModal
  - Focus returns to the opener after close
- **Depends on:** SEC-005, ERR-002, BUG-008, LEGAL-001
- **Execute:** `TASK-041` (batch 8), branch `fix/modal-a11y`, spec `docs/audit/specs/TASK-041.md`

#### N. API and Contracts

### [API-001] Validate request bodies in joinLabel and removeMember and stop trusting client name and email

- **Type:** Liability
- **Category:** N. API and Contracts
- **Severity:** P2
- **Effort:** M
- **Confidence:** High
- **Evidence:**
  - `teno-web/api/joinLabel.js:38`
  - `teno-web/api/joinLabel.js:48`
  - `teno-web/api/removeMember.js:51`
- **Problem:** joinLabel destructures req.body with no fallback, so a request with no body throws outside the try block. inviteToken, labelId and targetUid are never checked to be strings, and a labelId containing a slash throws inside doc() and returns 500. joinLabel stores a client-supplied name and email on the label when the token has none.
- **Impact:** Bad input produces 500s instead of 400s and noisy errors. A member can show any display name and email to the label owner.
- **Fix:** Add api/_lib/validate.js with isNonEmptyString(value, max) and isDocId(value). Return 400 for invalid inputs in both handlers, use req.body || {} in joinLabel, and take name and email from the token or from admin.auth().getUser(uid), never from the body.
- **Acceptance criteria:**
  - No body returns 400 in joinLabel
  - labelId "a/b" returns 400 in removeMember
  - A body name or email is ignored; the stored name and email come from the verified account
  - Existing API tests pass
- **Depends on:** ARCH-003
- **Execute:** `TASK-045` (batch 9), branch `fix/api-input-validation`, spec `docs/audit/specs/TASK-045.md`

#### O. Database

### [DB-001] Validate item field types and sizes in the Firestore rules

- **Type:** Improvement
- **Category:** O. Database
- **Severity:** P2
- **Effort:** M
- **Confidence:** High
- **Evidence:**
  - `firestore.rules:74`
  - `firestore.rules:86`
  - `teno-web/src/components/LinkStorer.jsx:229-231`
  - Command: git grep -c "maxLength" -- teno-web/src teno-extension/src returns no match, so no input has a length limit.
- **Problem:** Rules check ownership and membership but never the shape of the data. Any string of any length can be written to url, nickname, content or label, and any type to any field. No input in the UI has a maxLength either.
- **Impact:** A member can store megabytes in one field (a document is limited to 1 MiB) or a javascript: URL (see SEC-007), breaking the list for every other member. Bad types crash components that assume strings.
- **Fix:** Add validString(item, field, max) and validHttpUrl(item) helpers, require them in canCreateItem and the item update rules for links (url, altUrl, nickname, description, label) and prompts (title, content, label). Add maxLength to the matching form inputs from one constants file.
- **Acceptance criteria:**
  - Creating or updating a link with a non-http(s) url, or a nickname over 200 characters, is denied
  - Creating a prompt with content over 100000 characters is denied
  - Existing documents without the new constraints can still be read and deleted
  - The 83 existing rules tests still pass
- **Depends on:** SEC-004
- **Execute:** `TASK-042` (batch 8), branch `feat/rules-field-validation`, spec `docs/audit/specs/TASK-042.md`

### [DB-002] Enforce prompt version immutability and fixed label member keys in the rules

- **Type:** Liability
- **Category:** O. Database
- **Severity:** P2
- **Effort:** M
- **Confidence:** High
- **Evidence:**
  - `teno-web/src/lib/db.js:297`
  - `firestore.rules:159-162`
  - `firestore.rules:121`
  - CLAUDE.md "Fragile areas": prompt versions are immutable once saved. The rules do not enforce it.
- **Problem:** Any editor can overwrite the versions array of a prompt with a shorter or edited one, and the owner can add or remove keys of the label members map from the client (which diverges from memberUids, see SEC-001).
- **Impact:** Version history can be silently rewritten or lost. A members map edited by the client can grant read access (isMember also reads the members map) to a user who is not in memberUids.
- **Fix:** Prompt update must keep every existing version unchanged and only append. Label update by the owner must keep the same set of member keys and may only set role to editor or viewer.
- **Acceptance criteria:**
  - An update that removes or edits an existing version is denied; appending a version is allowed
  - An owner update that adds or removes a members key is denied; changing a role to viewer or editor is allowed; role owner for someone else is denied
  - Existing tests still pass
- **Depends on:** DB-001
- **Execute:** `TASK-046` (batch 9), branch `feat/rules-prompt-immutability`, spec `docs/audit/specs/TASK-046.md`

### [DB-003] Fix the data migration script: reuse of a committed batch, no idempotency, exit code 0 on failure

- **Type:** Liability
- **Category:** O. Database
- **Severity:** P2
- **Effort:** S
- **Confidence:** High
- **Evidence:**
  - `migrations/data/001_migrate_to_unified_schema.js:84-87`
  - `migrations/data/001_migrate_to_unified_schema.js:108`
  - `migrations/data/001_migrate_to_unified_schema.js:45`
  - `migrations/docs/COLLAB_MIGRATION.md:18`
- **Problem:** After batch.commit() at 499 documents the loop keeps adding to the same batch object, which Firestore rejects. A user with 499 or more links aborts the whole run (the error is caught, logged, and the process exits 0). Re-running creates a second label and a second copy of every link. The new label has no type field, which the app filters on. The collaboration migration doc points to a script path that does not exist.
- **Impact:** Rerunning the documented procedure duplicates data or stops half way while reporting success. This was written for a production run, so a repeat is likely.
- **Fix:** Create a new batch after each commit, skip users that already have a label with isDefaultMigrationLabel true, set type "links" on the label, support a --dry-run flag that commits nothing, and exit non-zero on error. Do not run it against a real project.
- **Acceptance criteria:**
  - node --check passes
  - With --dry-run nothing is written
  - A user already migrated is skipped
  - Batches are recreated after each commit
  - The process exits 1 on error
- **Depends on:** none
- **Execute:** `TASK-043` (batch 8), branch `fix/migration-001-batches`, spec `docs/audit/specs/TASK-043.md`

#### Q. Documentation

### [DOC-001] Correct the README and feature docs so they match the code

- **Type:** Inconsistency
- **Category:** Q. Documentation
- **Severity:** P2
- **Effort:** M
- **Confidence:** High
- **Evidence:**
  - `README.md:112`
  - `README.md:13`
  - `README.md:126`
  - `README.md:148`
  - `docs/features/core-modules.md:12`
  - `docs/features/dual-theme-system.md:23`
  - `docs/features/settings-and-compliance.md:18`
  - `docs/features/settings-and-compliance.md:11`
  - Command: git grep -niE "Notification\(|chrome.alarms" -- teno-web/src teno-extension/src returns no match. Actual: 15 test files, 443 tests.
- **Problem:** The README lists native desktop alert timers and a background service worker that the code does not have, states 13 test files and about 342 tests (actual 15 and 443), a manifest in public that does not exist, and MIT while package.json says ISC and no LICENSE file exists. The feature docs name components and files that do not exist (LinkList, CartList, base.css, api/deleteAccount.js, teno-export.json), and the README omits test:rules, test:coverage, Java and the Firebase CLI.
- **Impact:** New contributors follow steps that fail, and reviewers rely on wrong claims about features.
- **Fix:** Rewrite those statements to match the code (LinkStorer, index.css tokens, api/delete-account.js, teno-data-export-DATE.json from the DPDP page), document test:rules and test:coverage and the needed tools, remove the notification claim, and link docs/api.md once it exists.
- **Acceptance criteria:**
  - Every file name and command in README.md and docs/features exists
  - The README test counts match npm run test
  - The extension section no longer claims features the code lacks
- **Depends on:** CI-001, CI-002, TEST-001
- **Execute:** `TASK-055` (batch 11), branch `docs/readme-and-features-accuracy`, spec `docs/audit/specs/TASK-055.md`

#### R. Legal and Licensing

### [LEGAL-003] Make the privacy policy and DPDP page match what the app really collects and loads

- **Type:** Liability
- **Category:** R. Legal and Licensing
- **Severity:** P2
- **Effort:** M
- **Confidence:** Medium
- **Evidence:**
  - `teno-web/src/pages/PrivacyPage.jsx:42`
  - `teno-web/src/App.jsx:107`
  - `teno-web/src/components/LinkStorer.jsx:795`
  - `teno-web/src/index.css:3`
  - `teno-web/src/pages/DPDPPage.jsx:60`
  - `teno-web/src/pages/DPDPPage.jsx:52`
  - `teno-web/src/pages/SettingsPage.jsx:261`
  - `teno-web/api/joinLabel.js:115`
- **Problem:** The policy says nothing about browser storage of the profile (name, email, preferences are cached in localStorage), the Google Fonts requests, or the icon.horse request that sends every saved link domain to a third party. The DPDP page lists name, email, links, labels and reminders but not prompts, cart items, click counts, theme preferences, or that a member's name and email are shown to other members of a shared label. It promises profile edits in Settings, which has no such control. The policy gives no retention, cross-border transfer (Firebase and Vercel regions), breach, or children information, and its date is fixed text. Terms of Service and Terms and Conditions exist as two separate pages.
- **Impact:** Disclosures that do not match behaviour weaken the legal basis for processing and mislead users about who sees their data.
- **Fix:** Update the copy to state each item above. Whether to self-host fonts and drop icon.horse, and the retention and region facts, are owner decisions (OQ-3); this task fixes the statements that are provably wrong or missing from the code.
- **Acceptance criteria:**
  - The policy mentions localStorage profile caching, Google Fonts, icon.horse, prompts, cart items, click counts and preferences
  - Shared label member name and email visibility is disclosed
  - The DPDP page no longer promises profile editing
  - The policy date is a constant in lib/legal.js
- **Depends on:** LEGAL-001
- **Execute:** `TASK-047` (batch 9), branch `docs/privacy-policy-accuracy`, spec `docs/audit/specs/TASK-047.md`

### [LEGAL-004] Add a LICENSE file and make the license field consistent

- **Type:** Inconsistency
- **Category:** R. Legal and Licensing
- **Severity:** P2
- **Effort:** S
- **Confidence:** High
- **Evidence:**
  - Command: git ls-files | grep -i license returns nothing (no LICENSE file).
  - `README.md:148`
  - `teno-web/package.json:18`
  - `teno-extension/package.json:14`
- **Problem:** The README says MIT, both package.json files say ISC, and there is no LICENSE file.
- **Impact:** Without a license text nobody can legally reuse the code, and the two statements conflict.
- **Fix:** Add the standard MIT LICENSE text with the holder "Vishal Muralidharan" (the README author) and the year 2026, and set license to MIT in both package.json files. The choice of MIT over ISC is an owner decision (OQ-7); the README is the evidence.
- **Acceptance criteria:**
  - LICENSE exists at the root
  - Both package.json say MIT
  - README and files agree
- **Depends on:** none
- **Execute:** `TASK-048` (batch 9), branch `chore/add-license`, spec `docs/audit/specs/TASK-048.md`

## P3: when convenient (16)

#### B. Data and Privacy

### [INC-003] Write every timestamp as a Firestore Timestamp

- **Type:** Inconsistency
- **Category:** B. Data and Privacy
- **Severity:** P3
- **Effort:** M
- **Confidence:** High
- **Evidence:**
  - `teno-web/src/App.jsx:225`
  - `teno-web/src/api/user.js:84`
  - `teno-web/src/pages/LoginPage.jsx:114`
  - `teno-web/src/components/LinkStorer.jsx:308`
  - `teno-web/src/lib/db.js:101`
- **Problem:** createdAt on items is serverTimestamp, but lastClickedAt, favoritedAt, updatedAt on users and createdAt on users use client ISO strings. Every consumer needs a normaliser (toTimestamp in two places, toMs in LinkStorer, inline blocks in LinkStorer sorting).
- **Impact:** Client clocks decide order and times, date queries and rules cannot compare them, and the formats differ across documents.
- **Fix:** Write serverTimestamp() in these five places and keep the read normalisers for old data.
- **Acceptance criteria:**
  - No new Date().toISOString() is written to Firestore in src
  - Old string values still sort correctly
- **Depends on:** BUG-004, BUG-005, BUG-007, BUG-008, LEGAL-001, ARCH-004, PERF-001
- **Execute:** `TASK-056` (batch 11), branch `fix/server-timestamps`, spec `docs/audit/specs/TASK-056.md`

#### C. Correctness and Bugs

### [BUG-012] Chunk bulk deletes in db.js and delete every item type of a shared label

- **Type:** Liability
- **Category:** C. Correctness and Bugs
- **Severity:** P3
- **Effort:** S
- **Confidence:** High
- **Evidence:**
  - `teno-web/src/lib/db.js:247-252`
  - `teno-web/src/lib/db.js:345-351`
- **Problem:** deleteAllReminders and the two batchDelete* methods put every document in one writeBatch, which accepts 500 writes. The shared-label deletes also delete only prompts or links, so cart items and reminders that belong to the label stay behind with stale memberUids.
- **Impact:** The terminal command that clears all reminders fails for more than 500. Deleting a label leaves readable orphans.
- **Fix:** Add a private commitInChunks(operations, size = 450) and use it in the three methods.
- **Acceptance criteria:**
  - 600 reminders are deleted in two batches
  - No method in db.js builds an unbounded batch
- **Depends on:** none
- **Execute:** `TASK-051` (batch 10), branch `fix/db-chunked-deletes`, spec `docs/audit/specs/TASK-051.md`

#### D. Error Handling and Resilience

### [ERR-003] Add timeouts and tolerate non-JSON responses in the API calls from the client

- **Type:** Improvement
- **Category:** D. Error Handling and Resilience
- **Severity:** P3
- **Effort:** S
- **Confidence:** High
- **Evidence:**
  - `teno-web/src/pages/JoinSharedLabelPage.jsx:24`
  - `teno-web/src/pages/JoinSharedLabelPage.jsx:35`
  - `teno-web/src/api/user.js:10`
  - `teno-web/vercel.json:3`
- **Problem:** No fetch has a timeout or AbortController. The join page calls response.json() without a catch, and the SPA rewrite answers an unknown /api path with index.html and status 200, so a missing function shows as a JSON syntax error.
- **Impact:** The join and delete screens hang forever on a stalled request and show cryptic errors on a bad deploy.
- **Fix:** Add teno-web/src/lib/fetchJson.js (fetchJson(url, options, timeoutMs = 15000)) with AbortController, content-type check and clean error messages; use it in JoinSharedLabelPage, user.js and labels.js. Exclude /api from the SPA rewrite in vercel.json.
- **Acceptance criteria:**
  - A request that exceeds 15 s fails with "request timed out"
  - An HTML response gives "unexpected server response"
  - /api/* is not rewritten to index.html
- **Depends on:** SEC-001, API-001, DATA-003, SEC-010, SEC-008, API-002
- **Execute:** `TASK-064` (batch 13), branch `fix/fetch-timeouts`, spec `docs/audit/specs/TASK-064.md`

#### E. Inconsistencies

### [CI-002] Pin the Node version (.nvmrc and engines) to what the dependencies require

- **Type:** Inconsistency
- **Category:** E. Inconsistencies
- **Severity:** P3
- **Effort:** S
- **Confidence:** High
- **Evidence:**
  - Command: firebase-admin 14.4.0 engines {"node":">=22"}; vite 8.4.0 engines {"node":"^20.19.0 || >=22.12.0"}; eslint 10.15.0 engines {"node":"^20.19.0 || ^22.13.0 || >=24"}.
  - `README.md:29`
  - `.github/workflows/ci.yml:23`
  - Command: no .nvmrc, .node-version or engines field exists in either package.json.
- **Problem:** The README says Node 18+, CI uses the latest LTS, and the dependencies need Node 22 or at least 20.19. No file pins a version and Vercel picks its own default.
- **Impact:** A contributor on Node 18 gets install and build errors, and the deployed runtime of the API functions is not tied to what CI tests.
- **Fix:** Add .nvmrc with 22 at the root, add engines {"node": ">=22"} to both package.json files, set the README to Node 22, and use node-version-file in CI.
- **Acceptance criteria:**
  - .nvmrc exists and CI reads it
  - Both package.json have engines node >=22
  - README says Node 22
- **Depends on:** none
- **Execute:** `TASK-052` (batch 10), branch `chore/pin-node-version`, spec `docs/audit/specs/TASK-052.md`

### [INC-002] Make the share modal follow the minimalist theme rules

- **Type:** Inconsistency
- **Category:** E. Inconsistencies
- **Severity:** P3
- **Effort:** M
- **Confidence:** High
- **Evidence:**
  - `teno-web/src/components/ShareModal.jsx:56`
  - `teno-web/src/components/ShareModal.jsx:336`
  - `teno-web/src/components/ShareModal.jsx:310`
  - `teno-web/src/components/ShareModal.jsx:332`
  - `teno-web/src/components/TermsAgreementModal.jsx:40`
  - CLAUDE.md: Minimalist theme has zero border radius, bracketed text buttons, lowercase text and no graphical icons.
- **Problem:** ShareModal renders circular avatars, a rounded pill toggle, and lucide icons in every theme, and uses sentence-case text in titles. TermsAgreementModal, JoinSharedLabelPage and the login loading text use title case and fixed colours.
- **Impact:** The minimalist theme looks broken in the sharing flow and rule-enforcing review comments will recur.
- **Fix:** Branch on isModern for radius and icons in ShareModal and render bracketed text buttons in minimal (use ui.share strings). Lowercase the title strings for minimal in the other two files through uiConfig.
- **Acceptance criteria:**
  - In minimal mode ShareModal shows no svg, no border radius above 0, and lowercase text
  - Modern mode looks unchanged
- **Depends on:** SEC-005, ERR-002, UX-002
- **Execute:** `TASK-053` (batch 10), branch `fix/share-modal-minimal-theme`, spec `docs/audit/specs/TASK-053.md`

#### F. Architecture and Maintainability

### [ARCH-002] Remove the db.js methods nobody calls

- **Type:** Improvement
- **Category:** F. Architecture and Maintainability
- **Severity:** P3
- **Effort:** S
- **Confidence:** High
- **Evidence:**
  - `teno-web/src/lib/db.js:138`
  - `teno-web/src/lib/db.js:383`
  - `teno-web/src/lib/db.js:420`
  - Command: git grep for each of subscribeSharedCartItems, subscribeSharedReminders, addSharedCartItem, addSharedReminder, addSharedLabel, updateSharedLabel, addSharedLink, updateSharedLink, deleteSharedLink, subscribeSharedLinks, subscribeSharedLabels, batchDeleteShared* outside db.js and tests returns only the removed components (ARCH-001).
- **Problem:** About 20 methods in the 546-line data layer have no remaining caller after ARCH-001. addSharedLink contains an empty if block and a comment instead of code.
- **Impact:** The data layer looks like it supports sharing for cart, reminders and links when it does not (see BUG-002).
- **Fix:** Delete the unused methods and their tests, keeping the ones BUG-003 would need only if the owner decides to finish them (see OQ-5).
- **Acceptance criteria:**
  - No method without a caller remains
  - db.test.js passes with the matching tests removed
- **Depends on:** ARCH-001, BUG-012, BUG-011
- **Execute:** `TASK-057` (batch 11), branch `chore/db-remove-unused-methods`, spec `docs/audit/specs/TASK-057.md`

### [ARCH-005] Split the files over 400 lines and remove the duplicated web and extension components

- **Type:** Improvement
- **Category:** F. Architecture and Maintainability
- **Severity:** P3
- **Effort:** L
- **Confidence:** High
- **Evidence:**
  - Command: wc -l shows teno-web/src/index.css 3069, teno-extension/src/index.css 1517, teno-web/src/components/LinkStorer.jsx 1278, teno-extension/src/components/LinkStorer.jsx 907, teno-web/src/pages/SettingsPage.jsx 586, teno-web/tests/lib/db.test.js 570, teno-web/src/components/Terminal.jsx 553, teno-web/src/lib/db.js 546, teno-extension/src/components/Terminal.jsx 534, teno-web/src/components/PromptEditorModal.jsx 504, teno-web/src/App.jsx 469.
  - `teno-web/src/components/LinkStorer.jsx:8`
  - Command: Timer.jsx identical, Terminal.jsx 35 differing lines, LinkStorer 1278 vs 907 lines between the two apps.
- **Problem:** LinkStorer.jsx holds forms, list, sections, sharing and drag logic in one component of over 1000 lines. The extension keeps its own divergent copy. CSS is one 3069-line file per app.
- **Impact:** Changes need edits in two large files, and bugs such as SEC-007 and BUG-005 had to be found in both.
- **Fix:** This task stays whole and is not runnable until a design pass is done; when it is, split it into one task per extracted component (each at most one day). Design the split first: extract LinkForm, LinkItem and LabelSection, then a shared package for components used by both apps. This is too large and too ambiguous for a literal spec.
- **Acceptance criteria:**
  - No component file over 400 lines
  - Terminal and Timer exist once
  - All tests, lint and builds pass
- **Depends on:** ARCH-004, BUG-005, SEC-007
- **Execute:** not runnable. Needs a design pass (component boundaries and a shared package layout) before it can be cut into 5-file specs. Run /handoff to plan it.

#### G. Performance

### [PERF-002] Remove the fixed 2 second minimum loading screen

- **Type:** Improvement
- **Category:** G. Performance
- **Severity:** P3
- **Effort:** S
- **Confidence:** Medium
- **Evidence:**
  - `teno-web/src/App.jsx:91`
  - `teno-web/src/App.jsx:94`
  - `teno-web/src/ThemeContext.jsx:104`
- **Problem:** App keeps the loading screen for at least 2000 ms on every load, and switching the style mode shows it again for 1800 ms, whether or not the data is ready.
- **Impact:** About two seconds are added to every cold start for people who open the dashboard many times a day. This may be a deliberate brand moment (OQ-8).
- **Fix:** Replace the fixed timers by waiting for auth and theme only, and keep a minimum of 300 ms to avoid flicker. Put the numbers in teno-web/src/lib/timing.js.
- **Acceptance criteria:**
  - The loading screen ends as soon as auth and theme are ready after at least 300 ms
  - Existing ThemeContext and App behaviour tests pass
- **Depends on:** PERF-001, BUG-004, BUG-007, ARCH-004, INC-003
- **Execute:** `TASK-059` (batch 12), branch `perf/shorter-loading-screen`, spec `docs/audit/specs/TASK-059.md`

#### H. Testing

### [TEST-003] Add a smoke test for the extension so its build and shared lib are exercised

- **Type:** Improvement
- **Category:** H. Testing
- **Severity:** P3
- **Effort:** M
- **Confidence:** High
- **Evidence:**
  - `teno-extension/package.json:6`
  - Command: teno-extension has no test script, no test dependency and no tests; CLAUDE.md states the extension has no tests.
  - `.github/workflows/ci.yml:34`
- **Problem:** The extension has its own App, LinkStorer, Reminders, Prompts, Terminal and settings code with 3200 lines and no test at all; it only passes lint and a build in CI.
- **Impact:** Extension regressions (BUG-006, BUG-007, BUG-009) are found by hand.
- **Fix:** Add vitest, jsdom and Testing Library as dev dependencies, a vitest config and one test that renders the App with mocked firebase and checks the login page. Run it in CI.
- **Acceptance criteria:**
  - npm run test passes in teno-extension
  - CI runs it
- **Depends on:** DEP-001, BUG-009, BUG-007, ERR-001, ARCH-004
- **Execute:** `TASK-058` (batch 11), branch `test/extension-smoke`, spec `docs/audit/specs/TASK-058.md`

#### I. Dependencies and Supply Chain

### [DEP-002] Apply the patch and minor updates reported by npm outdated

- **Type:** Improvement
- **Category:** I. Dependencies and Supply Chain
- **Severity:** P3
- **Effort:** S
- **Confidence:** High
- **Evidence:**
  - Command: cd teno-web && npm outdated -> 14 packages behind (vite 8.4.0 -> 8.4.4, vitest 5.1.0 -> 5.1.2, react-router-dom 7.18.5 -> 7.18.8, lucide-react 1.72.0 -> 1.94.0, jsdom 31.0.1 -> 31.3.0, eslint 10.15.0 -> 10.17.0 and others).
  - Command: cd teno-extension && npm outdated -> 7 packages behind (vite 8.4.0 -> 8.4.4, lucide-react 1.82.0 -> 1.94.0, eslint 10.16.0 -> 10.17.0 and others).
  - Command: npm ci warns about deprecated node-domexception@1.0.0, uuid@9.0.1 and glob@10.5.0 (transitive through firebase-admin).
  - `.github/dependabot.yml:6`
- **Problem:** Both apps are one to several minor versions behind. The two lucide-react versions differ (1.72.0 and 1.82.0) and so do react (^19.3.1 and ^19.2.5), and the web app depends on firebase-admin only for the API folder.
- **Impact:** Low risk now; it grows as updates pile up between monthly Dependabot runs.
- **Fix:** Run npm update in both folders for the listed packages, align lucide-react and react ranges in the two package.json files, and rerun all checks.
- **Acceptance criteria:**
  - npm outdated shows nothing but major bumps
  - The two package.json files use the same range for react, react-dom, lucide-react, vite and eslint
- **Depends on:** DEP-001, CI-001, CI-002, TEST-003, SEC-010, ARCH-003, TEST-001
- **Execute:** `TASK-060` (batch 12), branch `chore/update-dependencies`, spec `docs/audit/specs/TASK-060.md`

#### J. Build, CI/CD, and Deploy

### [CI-004] Remove the dynamic imports of firebase.js that Vite reports as ineffective

- **Type:** Improvement
- **Category:** J. Build, CI/CD, and Deploy
- **Severity:** P3
- **Effort:** S
- **Confidence:** High
- **Evidence:**
  - Command: npm run build prints "[INEFFECTIVE_DYNAMIC_IMPORT] src/firebase.js is dynamically imported by src/components/LinkStorer.jsx, src/components/PromptsTab.jsx, src/components/Reminders.jsx but also statically imported ..."
  - `teno-web/src/components/LinkStorer.jsx:1130`
  - `teno-web/src/components/PromptsTab.jsx:169`
  - `teno-web/src/components/Reminders.jsx:252`
- **Problem:** Three components import firebase.js and firebase/firestore dynamically although both are already in the main bundle, so the dynamic import does nothing and the build warns.
- **Impact:** Build noise hides real warnings, and the code is harder to read.
- **Fix:** Import db, doc and getDoc statically at the top of the three components.
- **Acceptance criteria:**
  - npm run build prints no INEFFECTIVE_DYNAMIC_IMPORT warning
  - Share button behaviour unchanged
- **Depends on:** BUG-002, ERR-002, SEC-007, BUG-005
- **Execute:** `TASK-061` (batch 12), branch `chore/static-firebase-imports`, spec `docs/audit/specs/TASK-061.md`

#### M. Frontend, UX, and Accessibility

### [UX-003] Respect reduced motion and make the single-key tab shortcut safe

- **Type:** Improvement
- **Category:** M. Frontend, UX, and Accessibility
- **Severity:** P3
- **Effort:** S
- **Confidence:** High
- **Evidence:**
  - `teno-web/src/pages/DashboardPage.jsx:97`
  - Command: git grep -c "prefers-reduced-motion" -- teno-web/src/index.css teno-extension/src/index.css returns no match.
- **Problem:** Pressing s anywhere outside INPUT and TEXTAREA switches the tab, including in selects, contenteditable areas and with Ctrl or Cmd held (Cmd+S). Animations ignore the reduced-motion setting.
- **Impact:** Keyboard users and people with motion sensitivity cannot use or control the app comfortably.
- **Fix:** Ignore the shortcut when a modifier key is held or the target is a SELECT or contenteditable element, and add a prefers-reduced-motion block that disables transitions and animations.
- **Acceptance criteria:**
  - Cmd+S and Ctrl+S do not switch tabs
  - The shortcut is ignored in selects
  - index.css has a prefers-reduced-motion block
- **Depends on:** none
- **Execute:** `TASK-062` (batch 12), branch `fix/shortcut-and-reduced-motion`, spec `docs/audit/specs/TASK-062.md`

#### N. API and Contracts

### [API-002] Send the ID token in the Authorization header on every API call

- **Type:** Inconsistency
- **Category:** N. API and Contracts
- **Severity:** P3
- **Effort:** M
- **Confidence:** High
- **Evidence:**
  - `teno-web/src/api/user.js:13`
  - `teno-web/src/pages/JoinSharedLabelPage.jsx:29`
  - `teno-web/api/removeMember.js:37`
  - Command: api files are delete-account.js (kebab case), joinLabel.js and removeMember.js (camel case). No API documentation exists in the repo.
- **Problem:** delete-account reads the token from the Authorization header; joinLabel and removeMember read idToken from the JSON body. Two conventions, and tokens in bodies are more likely to end up in logs and request dumps.
- **Impact:** Harder to add shared middleware and easy to leak tokens in logs.
- **Fix:** Add api/_lib/auth.js with getBearerToken(req) that reads the header first and falls back to body.idToken, use it in joinLabel and removeMember, and send the header from the clients (SEC-001 helper and JoinSharedLabelPage). Keep the body fallback for old clients. The endpoint documentation is DOC-003.
- **Acceptance criteria:**
  - Both handlers accept the header
  - Old body-token requests still work
  - The client calls send the header
  - npm run lint, test and build pass
- **Depends on:** API-001, SEC-001, ARCH-003, OBS-001
- **Execute:** `TASK-063` (batch 12), branch `refactor/api-bearer-auth`, spec `docs/audit/specs/TASK-063.md`

#### O. Database

### [DB-004] Drop Firestore indexes that no query uses

- **Type:** Improvement
- **Category:** O. Database
- **Severity:** P3
- **Effort:** S
- **Confidence:** Medium
- **Evidence:**
  - `firestore.indexes.json:26`
  - `firestore.indexes.json:64`
  - Command: git grep -nE "orderBy\(" -- teno-web/src teno-extension/src returns no call (orderBy is only imported in two extension files).
- **Problem:** Four composite indexes involve fields no query orders by (order, isFavorite with createdAt) and one is for the legacy shared_links collection. Sorting happens on the client.
- **Impact:** Each index adds write cost and storage with no read benefit.
- **Fix:** Remove the unused index entries after confirming in the Firebase console that none is used. The agent removes them from the file; deployment is the owner's step.
- **Acceptance criteria:**
  - firestore.indexes.json is valid JSON
  - Only indexes used by a current query remain
- **Depends on:** SEC-006
- **Execute:** `TASK-065` (batch 13), branch `chore/prune-indexes`, spec `docs/audit/specs/TASK-065.md`

#### Q. Documentation

### [DOC-002] Fix the migration documents: paths, branch name and hosting

- **Type:** Inconsistency
- **Category:** Q. Documentation
- **Severity:** P3
- **Effort:** S
- **Confidence:** High
- **Evidence:**
  - `migrations/docs/COLLAB_MIGRATION.md:18`
  - `migrations/docs/ROLLOUT_PLAN.md:49`
  - `migrations/docs/ROLLOUT_PLAN.md:47`
  - Command: ls migrations shows data, docs and rules; the default branch is master; hosting is Vercel (teno-web/vercel.json).
- **Problem:** The collaboration guide names a script path that does not exist, the rollout plan says main and Firebase Hosting while the repo uses master and Vercel, and both describe the migration as safe to rerun (see DB-003).
- **Impact:** An operator following the guide runs commands that fail or deploy to the wrong place.
- **Fix:** Correct the three statements, add the add_label_type script as migrations/data/002_add_label_type.js content or say it was run inline, and link the --dry-run flag from DB-003.
- **Acceptance criteria:**
  - No path in the two documents points to a missing file
  - Branch and hosting names match the repo
- **Depends on:** DB-003
- **Execute:** `TASK-066` (batch 13), branch `docs/migration-docs-accuracy`, spec `docs/audit/specs/TASK-066.md`

### [DOC-003] Document the three API endpoints and the health endpoint in docs/api.md

- **Type:** Improvement
- **Category:** Q. Documentation
- **Severity:** P3
- **Effort:** S
- **Confidence:** High
- **Evidence:**
  - Command: git ls-files docs returns no API document; the endpoints are teno-web/api/joinLabel.js, removeMember.js, delete-account.js.
  - `teno-web/api/removeMember.js:32`
- **Problem:** The request and response contract of each serverless function exists only in its source. The README does not list them and docs/features names a file (api/deleteAccount.js) that does not exist.
- **Impact:** New contributors and the extension author must read the handlers to learn the inputs and errors.
- **Fix:** Create docs/api.md with one section per endpoint: method, auth (Authorization bearer header, with the body idToken fallback), request fields, success body and every error status.
- **Acceptance criteria:**
  - docs/api.md lists POST /api/joinLabel, POST /api/removeMember, POST /api/delete-account and GET /api/health
  - Each lists method, auth, request fields, success body and error codes that match the handler source
- **Depends on:** API-002
- **Execute:** `TASK-067` (batch 13), branch `docs/api-endpoints`, spec `docs/audit/specs/TASK-067.md`

## 8. Suggested order of work

How to run it with the project pipeline. One batch at a time, because every spec is cut from `master` and later batches need the merged code of earlier ones:

1. For each task of the batch run `/handoff Implement docs/audit/specs/TASK-NNN.md`. `/handoff` creates the branch, commits the failing tests listed in the spec, writes the real spec into `.agents/handoff/` and sets the INDEX row to `spec ready`. Run the tasks in table order: `/handoff` takes the next free number, so the numbers in `docs/audit/specs/` then match the numbers in `.agents/handoff/`. If they ever differ, the audit id (for example SEC-001) is the stable key.
2. Run `bash .agents/handoff/queue-check.sh TASK-aaa TASK-bbb ...` for the ids of the batch. The batches below were built so this check passes.
3. Run `/execute`. It runs every `spec ready` task in table order.
4. Run `/review-handoff`, merge, then start the next batch.

Specs that depend on an unmerged task are never in the same batch, and two specs that touch the same file are never in the same batch. Inside those limits each task is placed as early as it can go, highest severity first, with at most 5 tasks per batch. Owner actions are listed after the batches and do not block them.

**Batch 1** (5 tasks, independent: no shared files)

| Handoff | Audit id | Sev | Effort | Title | Needs |
| --- | --- | --- | --- | --- | --- |
| TASK-004 | SEC-001 | P0 | M | Make kick and leave actually revoke label access by calling /api/removeMember | - |
| TASK-005 | SEC-003 | P1 | S | Stop the users/{userId} wildcard from overriding the protected-field and delete guards | - |
| TASK-006 | DATA-003 | P1 | M | Make the data export include prompts, links in both schemas, settings and shared items | - |
| TASK-007 | BUG-001 | P1 | M | Make the new_db_schema flag reachable and read it from the same place in web and extension | - |
| TASK-008 | BUG-002 | P1 | S | Hide the share button on links, cart and reminders until their items can be shared | - |

**Batch 2** (5 tasks, independent: no shared files)

| Handoff | Audit id | Sev | Effort | Title | Needs |
| --- | --- | --- | --- | --- | --- |
| TASK-009 | SEC-004 | P1 | S | Lock down the legacy shared_labels and shared_links rules | TASK-005 |
| TASK-010 | SEC-005 | P1 | S | Replace 32-bit and 48-bit invite tokens with 128-bit tokens and rotate them when sharing is switched off | TASK-004 |
| TASK-011 | DEP-001 | P1 | S | Fix the high-severity npm audit findings in both apps | - |
| TASK-012 | SEC-007 | P2 | M | Refuse to open saved URLs that are not http or https | - |
| TASK-013 | SEC-008 | P2 | M | Add security headers and a Content-Security-Policy (report-only first) to both Vercel configs | - |

**Batch 3** (5 tasks, independent: no shared files)

| Handoff | Audit id | Sev | Effort | Title | Needs |
| --- | --- | --- | --- | --- | --- |
| TASK-014 | SEC-006 | P1 | M | Store invite tokens in an owner-only document and let joinLabel read it (backend half) | TASK-010, TASK-009 |
| TASK-015 | CI-001 | P1 | M | Run the Firestore rules tests in CI and declare firebase-tools as a dev dependency | - |
| TASK-016 | SEC-009 | P2 | S | Ignore service account files and the migration credentials folder | - |
| TASK-017 | BUG-005 | P2 | M | Stop overwriting createdAt with sort positions; use a separate sortKey (web) | - |
| TASK-018 | BUG-004 | P2 | S | Unsubscribe the user-profile listener when the user changes or signs out | - |

**Batch 4** (5 tasks, independent: no shared files)

| Handoff | Audit id | Sev | Effort | Title | Needs |
| --- | --- | --- | --- | --- | --- |
| TASK-019 | SEC-012 | P1 | M | Show and write the invite link in the owner-only document (UI half of SEC-006) | TASK-014, TASK-004 |
| TASK-020 | BUG-006 | P2 | S | Use sortKey in the extension LinkStorer and align the favorite timestamp type | TASK-017 |
| TASK-021 | BUG-007 | P2 | S | Record link clicks for cart items on the right path | - |
| TASK-022 | BUG-008 | P2 | S | Create the user profile safely so accepting the terms cannot fail on a missing document | - |
| TASK-023 | BUG-010 | P2 | S | Do not send labelId and memberUids when updating an existing prompt | - |

**Batch 5** (5 tasks, independent: no shared files)

| Handoff | Audit id | Sev | Effort | Title | Needs |
| --- | --- | --- | --- | --- | --- |
| TASK-024 | LEGAL-001 | P1 | M | Collect real terms consent at sign-up instead of writing agreed_to_terms true | TASK-022 |
| TASK-025 | BUG-009 | P2 | S | Remove the extension migrateExistingData that queries whole root collections at every login | - |
| TASK-026 | BUG-011 | P2 | M | Make prompt version writes atomic and bounded | - |
| TASK-027 | ERR-001 | P2 | S | Add an error boundary so a render error does not blank the whole app | - |
| TASK-028 | ERR-002 | P2 | M | Handle failures when adding links and reminders and when the share modal saves | TASK-004 |

**Batch 6** (5 tasks, independent: no shared files)

| Handoff | Audit id | Sev | Effort | Title | Needs |
| --- | --- | --- | --- | --- | --- |
| TASK-029 | ARCH-004 | P2 | S | Share the App helper functions that web and extension both copy | TASK-018, TASK-021, TASK-025 |
| TASK-030 | ARCH-001 | P2 | S | Delete the unmounted shared-label components and the dead status branches | - |
| TASK-031 | TEST-001 | P2 | S | Make the coverage gate real: set achievable thresholds and run them in CI | - |
| TASK-032 | TEST-002 | P2 | M | Add tests for the settings page: password change and account deletion | - |
| TASK-033 | ARCH-003 | P2 | M | Share one Firebase Admin initialiser across the API functions and fail clearly when it is misconfigured | - |

**Batch 7** (5 tasks, independent: no shared files)

| Handoff | Audit id | Sev | Effort | Title | Needs |
| --- | --- | --- | --- | --- | --- |
| TASK-034 | DATA-001 | P1 | M | Make account deletion remove all of the user's own data in pages and stop before deleting the Auth user if any step fails | TASK-033 |
| TASK-035 | PERF-001 | P2 | S | Stop re-rendering the whole app 25 times a second while the timer runs | TASK-018, TASK-021, TASK-029 |
| TASK-036 | CI-003 | P2 | S | Add a secret scan and a dependency audit to CI | TASK-011 |
| TASK-037 | CFG-001 | P2 | S | Fail early with a clear message when the Firebase client config is missing | - |
| TASK-038 | CFG-002 | P2 | S | Document and script how the admin custom claim is granted | - |

**Batch 8** (5 tasks, independent: no shared files)

| Handoff | Audit id | Sev | Effort | Title | Needs |
| --- | --- | --- | --- | --- | --- |
| TASK-039 | DATA-002 | P1 | M | On account deletion, remove the user from other people's labels and handle shared labels they own | TASK-034 |
| TASK-040 | UX-001 | P2 | S | Label the login and sign-up fields and add autocomplete attributes | TASK-024 |
| TASK-041 | UX-002 | P2 | M | Give the modals dialog semantics, Escape to close and focus handling | TASK-010, TASK-028, TASK-022, TASK-024 |
| TASK-042 | DB-001 | P2 | M | Validate item field types and sizes in the Firestore rules | TASK-009 |
| TASK-043 | DB-003 | P2 | S | Fix the data migration script: reuse of a committed batch, no idempotency, exit code 0 on failure | - |

**Batch 9** (5 tasks, independent: no shared files)

| Handoff | Audit id | Sev | Effort | Title | Needs |
| --- | --- | --- | --- | --- | --- |
| TASK-044 | SEC-010 | P2 | M | Require a fresh sign-in and a non-revoked token for account deletion | TASK-039 |
| TASK-045 | API-001 | P2 | M | Validate request bodies in joinLabel and removeMember and stop trusting client name and email | TASK-033 |
| TASK-046 | DB-002 | P2 | M | Enforce prompt version immutability and fixed label member keys in the rules | TASK-042 |
| TASK-047 | LEGAL-003 | P2 | M | Make the privacy policy and DPDP page match what the app really collects and loads | TASK-024 |
| TASK-048 | LEGAL-004 | P2 | S | Add a LICENSE file and make the license field consistent | - |

**Batch 10** (5 tasks, independent: no shared files)

| Handoff | Audit id | Sev | Effort | Title | Needs |
| --- | --- | --- | --- | --- | --- |
| TASK-049 | SEC-011 | P2 | M | Limit failed invite-token attempts per user on /api/joinLabel | TASK-033, TASK-045 |
| TASK-050 | INC-001 | P2 | S | Apply the same password policy on sign-up and in the settings page | TASK-024, TASK-044 |
| TASK-051 | BUG-012 | P3 | S | Chunk bulk deletes in db.js and delete every item type of a shared label | - |
| TASK-052 | CI-002 | P3 | S | Pin the Node version (.nvmrc and engines) to what the dependencies require | - |
| TASK-053 | INC-002 | P3 | M | Make the share modal follow the minimalist theme rules | TASK-010, TASK-028, TASK-041 |

**Batch 11** (5 tasks, independent: no shared files)

| Handoff | Audit id | Sev | Effort | Title | Needs |
| --- | --- | --- | --- | --- | --- |
| TASK-054 | OBS-001 | P2 | M | Add a health endpoint and structured JSON logs with a request id to the API | TASK-033, TASK-039, TASK-045, TASK-044, TASK-049 |
| TASK-055 | DOC-001 | P2 | M | Correct the README and feature docs so they match the code | TASK-015, TASK-052, TASK-031 |
| TASK-056 | INC-003 | P3 | M | Write every timestamp as a Firestore Timestamp | TASK-018, TASK-017, TASK-021, TASK-022, TASK-024, TASK-029, TASK-035 |
| TASK-057 | ARCH-002 | P3 | S | Remove the db.js methods nobody calls | TASK-030, TASK-051, TASK-026 |
| TASK-058 | TEST-003 | P3 | M | Add a smoke test for the extension so its build and shared lib are exercised | TASK-011, TASK-025, TASK-021, TASK-027, TASK-029 |

**Batch 12** (5 tasks, independent: no shared files)

| Handoff | Audit id | Sev | Effort | Title | Needs |
| --- | --- | --- | --- | --- | --- |
| TASK-059 | PERF-002 | P3 | S | Remove the fixed 2 second minimum loading screen | TASK-035, TASK-018, TASK-021, TASK-029, TASK-056 |
| TASK-060 | DEP-002 | P3 | S | Apply the patch and minor updates reported by npm outdated | TASK-011, TASK-015, TASK-052, TASK-058, TASK-044, TASK-033, TASK-031 |
| TASK-061 | CI-004 | P3 | S | Remove the dynamic imports of firebase.js that Vite reports as ineffective | TASK-008, TASK-028, TASK-012, TASK-017 |
| TASK-062 | UX-003 | P3 | S | Respect reduced motion and make the single-key tab shortcut safe | - |
| TASK-063 | API-002 | P3 | M | Send the ID token in the Authorization header on every API call | TASK-045, TASK-004, TASK-033, TASK-054 |

**Batch 13** (4 tasks, independent: no shared files)

| Handoff | Audit id | Sev | Effort | Title | Needs |
| --- | --- | --- | --- | --- | --- |
| TASK-064 | ERR-003 | P3 | S | Add timeouts and tolerate non-JSON responses in the API calls from the client | TASK-004, TASK-045, TASK-006, TASK-044, TASK-013, TASK-063 |
| TASK-065 | DB-004 | P3 | S | Drop Firestore indexes that no query uses | TASK-014 |
| TASK-066 | DOC-002 | P3 | S | Fix the migration documents: paths, branch name and hosting | TASK-043 |
| TASK-067 | DOC-003 | P3 | S | Document the three API endpoints and the health endpoint in docs/api.md | TASK-063 |

**Owner actions (not runnable by `/execute`)**

- **SEC-002** (P0) Record the committed Firebase web config in git history and confirm key restrictions (brief rule 4). Needs console access to the production Firebase project. Not runnable by an agent.
- **BUG-003** (P1) Write shared reminders and cart items to the root collections when their label is shared. Blocked on a product decision (finish or remove shared reminders, cart and links) and on the schema migration. See OQ-2 and OQ-5.
- **LEGAL-002** (P1) Fill the legal placeholders that are shown to users. Needs legal facts (names, emails, jurisdiction) that only the owner can supply. See OQ-3.
- **ARCH-005** (P3) Split the files over 400 lines and remove the duplicated web and extension components. Needs a design pass (component boundaries and a shared package layout) before it can be cut into 5-file specs. Run /handoff to plan it.
- **CI-005** (P1) Commit a Manifest V3 manifest so the extension build can be loaded in Chrome. The background script and its permissions are missing from the repository. See OQ-6.

## 9. Open questions


Suspicions that could not be proven from the repository, and decisions that only the owner can make.

- **OQ-1 (SEC-002).** Is the Firebase web API key restricted (HTTP referrers, API scope) and is App Check enabled? Was `VITE_ADMIN_UID` ever the value of a real account, and was an admin custom claim ever granted (CFG-002)? Is a history rewrite wanted, or is rotating the key enough? A rewrite is an owner decision because it changes every commit id.
- **OQ-2 (BUG-001).** Is `new_db_schema` intentionally off in production? Which schema holds the live data (`users/{uid}/saved_links` or root `links`)? The answer decides how urgent SEC-003 and SEC-004 are and whether DB-003 is needed.
- **OQ-3 (LEGAL-002, LEGAL-003).** Legal facts only the owner can supply: grievance officer name and contact, contact email, governing jurisdiction, data retention periods and data region. Also whether to self-host the fonts and stop calling `icon.horse` per saved domain.
- **OQ-4 (DATA-002).** When a user who owns shared labels deletes their account, should the labels be deleted or ownership transferred? The audit assumes the labels are deleted after the members are told.
- **OQ-5 (BUG-002, BUG-003).** Should shared reminders, cart and links be finished or removed? BUG-002 hides the button until then.
- **OQ-6 (CI-005).** The extension needs a Manifest V3 manifest and a background script (the popup reads `pendingWebsiteAdd`, which nothing in the repo writes). Where are they kept?
- **OQ-7 (LEGAL-004).** MIT (README) or ISC (`package.json`)? There is no LICENSE file.
- **OQ-8 (PERF-002).** Is the fixed 2 second splash screen intentional branding?
- **OQ-9 (SEC-004).** Does legacy `shared_labels` or `shared_links` data still exist in production? If not, the rules can be deleted instead of tightened.
- **OQ-10 (SEC-006).** Should invite links grant editor or viewer? `joinLabel` makes every joiner an editor.
- **OQ-11.** Which error-tracking service should be used (OBS-001 adds structured logs only)?
- **OQ-12 (LEGAL-003).** The privacy page says a password reset link is valid for 5 minutes. That is a Firebase console setting that could not be verified.
- **OQ-13.** Backups, point-in-time recovery and a staging project: `.firebaserc` names only the production project, and no backup configuration is in the repository. Not verifiable from code.
- **OQ-14.** `AGENTS.md` says never to push unless asked. The audit brief ordered the push and merge of its own branch, so it was done for `docs/audit/` only.
- **OQ-15.** A dependency license scan was not run (no network scan tool in the allowed set). Run it before release.


## 10. Coverage appendix


**Scope.** Commit `17215634cb0d089152ac304395f19ab3bb52e152`, 241 tracked files. 148 are project-owned and were in scope (26,182 lines).

**Skipped (generated, vendored or third-party), by design of the brief:** `node_modules/`, `dist/`, `coverage/`, lock files (read only for versions), `.agents/skills/` and similar third-party pipeline skill files (93 tracked files), `.agents/vendor/` (gitignored), SVG and image assets.

**Reading depth. This is a limit of the audit, stated plainly.** The brief asks for every file to be reviewed. These files were read in full or nearly in full: `firestore.rules`, the three API functions, `lib/db.js`, `src/api/user.js`, `firebase.js`, `FeatureFlagContext`, `featureFlags.js`, the web `App.jsx`, `GenerateInvite`, `JoinSharedLabelPage`, `ShareModal`, `TermsAgreementModal`, `DPDPPage`, `PrivacyPage`, `MembersModal` (first 160 lines), `ThemeContext` (first 120), `LoginPage` (first 150 plus searches), `SettingsPage` (about 60%), every config file (`vite`, `eslint`, both `package.json`, `ci.yml`, `dependabot.yml`, `firebase.json`, `.firebaserc`, both `vercel.json`, both `.env.example`), the README, SECURITY.md, the settings and compliance feature doc, the migration script and rollout plan, and the handoff kit and workflows.

These were checked by targeted searches and partial reads only, so findings there may be incomplete: both `LinkStorer` files, `Reminders`, `PromptsTab`, `PromptEditorModal`, `PromptCard`, `Terminal`, `Timer`, `uiConfig`, `themeTranslations`, `SharedLabelsTab`, `SharedLabelGroup`, the extension pages, all CSS (about 4,600 lines), `typingCaret` (first 60 lines), the test files (counts, `setup.js` and structure) and the remaining feature docs. A second pass over these is the first follow-up to schedule.

**Commands run** (all local): `git status, branch, remote, log, grep, ls-files, check-ignore`; `gh auth status`; in both apps `npm ci`, `npm run lint`, `npm run build`, `npm audit`, `npm outdated`; in teno-web `npm run test`, `npm run test:coverage`, `npm run test:rules`; three `firebase emulators:exec` experiments against demo project ids; `wc`, `diff`, `node -e` (engine fields) and `test -e`. Test and coverage output created an untracked `teno-web/coverage/` folder which was deleted (TEST-001 asks for it to be ignored).

**Categories checked with no findings.** P (AI and LLM usage): the repository makes no call to any model API. A case-insensitive search of the web src and api folders, the extension src folder and both package.json files for anthropic, openai, gemini, generativeai, llm and completion returned no match. The prompt vault only stores and versions text typed by the user (its versioning problems are BUG-010 and BUG-011, and its rules are DB-002). Every other category A to R has at least one task.

**Not verified.** Anything that lives in the Firebase or Vercel consoles (key restrictions, App Check, auth settings, backups, environment variables), production data, rendering in a real browser, and runtime behavior of the Chrome extension (no manifest in the repository).

**Counts.** 69 tasks. Every cited path and line was resolved from the file text by the generator at the audited commit, and the generator fails if a cited text is missing.

