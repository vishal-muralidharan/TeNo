/**
 * Reads one feature flag on the server. The list of flags is teno-web/src/utils/featureFlags.js.
 * Only an explicit false switches a feature off. A read that fails leaves it on, as in the web app.
 */
export async function isFlagOn(db, key) {
  try {
    const snapshot = await db.collection('system_config').doc('feature_flags').get();
    return snapshot.data()?.[key] !== false;
  } catch {
    return true;
  }
}
