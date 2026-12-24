# TeNo Unified Schema: Rollout & Execution Plan

This document outlines the chronological procedure required to safely execute the database migration from the old `users/{uid}/saved_links` architecture to the new unified `labels` and `links` architecture in production.

## 1. Credentials Setup (Admin SDK)

Before running the data migration script, ensure you have the proper credentials to bypass Firestore Security Rules (since the rules do not allow you to read all users' data normally).

**Option A (Recommended): Application Default Credentials**
1. Install the Google Cloud CLI (`gcloud`).
2. Run the following command in your terminal and log in with the Google account associated with the Firebase project:
   ```bash
   gcloud auth application-default login
   ```
3. In `migrations/data/001_migrate_to_unified_schema.js`, replace the `cert()` call with `applicationDefault()` from `firebase-admin/app`. The script now uses `cert()` with the key file in `scripts/migration/`.

**Option B (Current): Local Service Account JSON**
Ensure your `service-account.json` file is present in `scripts/migration/` (as it currently is on your local machine) since the script is hardcoded to look for it there. Do **not** commit this file.

## 2. Deploy New Security Rules

Before migrating the data, we must deploy the new rules to ensure any newly written data is properly secured. The new rules already contain backwards-compatibility for the old read/write paths just in case.

Run the following command from the project root:
```bash
firebase deploy --only firestore:rules
```

## 3. Execute Data Migration

With the credentials set up and the rules deployed, you can safely run the migration script.

1. Run `npm ci --prefix teno-web` first. The script loads `firebase-admin` from `teno-web`.
2. Run a dry run from the project root first. It writes nothing, but it still needs the key file and reads production data:
   ```bash
   node migrations/data/001_migrate_to_unified_schema.js --dry-run
   ```
3. Then run the migration for real from the project root:
   ```bash
   node migrations/data/001_migrate_to_unified_schema.js
   ```
4. Monitor the terminal output. It will log progress batch-by-batch.
5. **Safety Check:** The script is additive. It never deletes data from `users/{uid}/saved_links`. A rerun after a stopped run is safe: links already copied are skipped (matched by `migratedFrom`), and the existing `isDefaultMigrationLabel` label is reused, so it makes no duplicates. It is safe only before users work on the new schema. A migrated link that a user has since deleted would be copied again, because the old `saved_links` copy is still there.

## 4. Deploy Frontend

Once the data is successfully copied to the root `labels` and `links` collections, deploy your updated frontend code (which has been refactored to point to the new unified paths).

Vercel deploys the teno-web folder on push to master.

## 5. Cleanup Phase (Post-Rollout)

Do **NOT** delete the old `saved_links` subcollections immediately. Wait for at least 1-2 weeks to ensure the new architecture is stable and no users are reporting missing data.

Once you are confident the system is stable:
1. Create a new cleanup script (e.g., `migrations/data/003_cleanup_old_schema.js`).
2. The script should iterate through `users`, fetch the `saved_links` subcollection, and delete those documents.
3. Once the data is deleted, you can update `firestore.rules` one last time to remove the `match /{document=**}` block inside `users/{userId}` to fully lock down those paths.
