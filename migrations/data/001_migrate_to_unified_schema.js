const { createRequire } = require('module');

// Batches hold at most 500 writes. Stay under that limit.
const MAX_BATCH_WRITES = 450;

// Copies users/{uid}/saved_links into the root labels and links collections.
// Safe to run again: links already copied (matched by migratedFrom) are skipped.
// Errors are thrown to the caller.
async function migrateData(db, { FieldValue, dryRun = false, write }) {
  write('Starting migration to unified labels/links schema...');

  const usersSnapshot = await db.collection('users').get();
  write(`Found ${usersSnapshot.size} users to process.`);

  let totalLinksMigrated = 0;

  for (const userDoc of usersSnapshot.docs) {
    const uid = userDoc.id;
    write(`\nProcessing user: ${uid}`);

    const savedLinksSnapshot = await userDoc.ref.collection('saved_links').get();

    if (savedLinksSnapshot.empty) {
      write(`  No saved_links found for user ${uid}, skipping.`);
      continue;
    }

    const existingLabels = await db
      .collection('labels')
      .where('ownerId', '==', uid)
      .where('isDefaultMigrationLabel', '==', true)
      .get();

    const migratedSnapshot = await db.collection('links').where('ownerId', '==', uid).get();
    const migratedPaths = new Set(migratedSnapshot.docs.map((doc) => doc.data().migratedFrom));

    const linksToCopy = savedLinksSnapshot.docs.filter((linkDoc) => !migratedPaths.has(linkDoc.ref.path));

    if (linksToCopy.length === 0) {
      const leftoverLabel = existingLabels.empty ? null : existingLabels.docs[0];
      if (!dryRun && leftoverLabel && leftoverLabel.data().type === undefined) {
        const typeBatch = db.batch();
        typeBatch.update(leftoverLabel.ref, { type: 'links' });
        await typeBatch.commit();
        write(`  Added type to the existing label for user ${uid}.`);
      }
      write(`  All links for user ${uid} are already migrated, skipping.`);
      continue;
    }

    write(`  Found ${linksToCopy.length} links to migrate.`);

    let labelRef;
    let labelIsNew = false;
    let labelNeedsType = false;

    if (existingLabels.empty) {
      labelRef = db.collection('labels').doc(); // Auto-generated ID
      labelIsNew = true;
    } else {
      const existingLabel = existingLabels.docs[0];
      labelRef = existingLabel.ref;
      labelNeedsType = existingLabel.data().type === undefined;
    }

    const labelData = {
      name: 'Saved Links',
      type: 'links',
      ownerId: uid,
      memberUids: [uid],
      isShared: false,
      members: {
        [uid]: { role: 'owner', joinedAt: FieldValue.serverTimestamp() }
      },
      visibility: 'private',
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
      isDefaultMigrationLabel: true // helpful flag for debugging
    };

    if (dryRun) {
      write(`  Dry run: would ${labelIsNew ? 'create' : 'reuse'} the label for user ${uid}${labelNeedsType ? ' and add its type' : ''}.`);
      write(`  Dry run: would copy ${linksToCopy.length} links for user ${uid}.`);
      totalLinksMigrated += linksToCopy.length;
      continue;
    }

    let batch = db.batch();
    let writesInBatch = 0;

    const commitBatch = async () => {
      write(`  Committing batch of ${writesInBatch} documents for user ${uid}...`);
      await batch.commit();
      batch = db.batch();
      writesInBatch = 0;
    };

    if (labelIsNew) {
      batch.set(labelRef, labelData);
      writesInBatch += 1;
    } else if (labelNeedsType) {
      batch.update(labelRef, { type: 'links' });
      writesInBatch += 1;
    }

    for (const linkDoc of linksToCopy) {
      if (writesInBatch >= MAX_BATCH_WRITES) {
        await commitBatch();
      }

      // Generate a new ID in the root links collection
      // We could reuse linkDoc.id, but letting Firestore generate is safer to avoid collisions
      const newLinkRef = db.collection('links').doc();

      const newLinkData = {
        ...linkDoc.data(),
        labelId: labelRef.id,
        ownerId: uid,
        memberUids: [uid],
        migratedFrom: linkDoc.ref.path // Helpful for tracing back
      };

      batch.set(newLinkRef, newLinkData);
      writesInBatch += 1;
      totalLinksMigrated += 1;
    }

    if (writesInBatch > 0) {
      await commitBatch();
    }

    write(`  Successfully migrated user ${uid}.`);
  }

  if (dryRun) {
    write(`\nDry run finished. Links that would be migrated: ${totalLinksMigrated}`);
    write('Nothing was written.');
  } else {
    write(`\nMigration completed! Total links migrated: ${totalLinksMigrated}`);
  }
  write('NOTE: Old data in users/{uid}/saved_links was NOT deleted and is safe.');

  return { totalLinksMigrated };
}

async function main() {
  const write = (line) => process.stdout.write(line + '\n');
  const dryRun = process.argv.includes('--dry-run');

  try {
    // Loaded here, never at require time, so requiring this file runs nothing.
    const requireWeb = createRequire(require.resolve('../../teno-web/package.json'));
    const { initializeApp, cert } = requireWeb('firebase-admin/app');
    const { getFirestore, FieldValue } = requireWeb('firebase-admin/firestore');

    // We use the service account file you already have in scripts/migration/
    const serviceAccount = require('../../scripts/migration/service-account.json');
    initializeApp({ credential: cert(serviceAccount) });
    write('Successfully initialized Firebase Admin using local service-account.json');

    const db = getFirestore();
    await migrateData(db, { FieldValue, dryRun, write });
  } catch (error) {
    write('Migration failed due to an error:');
    write(String(error && error.stack ? error.stack : error));
    process.exitCode = 1;
  }

  process.exit(process.exitCode || 0);
}

module.exports = { migrateData };

if (require.main === module) {
  main();
}
