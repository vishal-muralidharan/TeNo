import { getAdminAuth, getAdminDb } from './_lib/admin.js';
import { deleteUserData } from './_lib/deleteUserData.js';
import { getRequestId, logEvent } from './_lib/log.js';

export default async function handler(req, res) {
  const requestId = getRequestId(req);

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed', requestId });
  }

  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Unauthorized: Missing or invalid token', requestId });
  }

  const idToken = authHeader.split('Bearer ')[1];

  let uid;
  let auth;
  let db;
  try {
    auth = getAdminAuth();
    db = getAdminDb();
  } catch (error) {
    logEvent('error', 'delete-account.failed', { requestId, uid, message: error.message });
    return res.status(500).json({ error: 'Server misconfigured', requestId });
  }

  let decodedToken;
  try {
    decodedToken = await auth.verifyIdToken(idToken, true);
  } catch {
    return res.status(401).json({ error: 'Unauthorized: Invalid token', requestId });
  }

  uid = decodedToken.uid;
  if (!decodedToken.auth_time || Math.floor(Date.now() / 1000) - decodedToken.auth_time > 300) {
    return res.status(401).json({ error: 'recent-login-required', requestId });
  }

  try {
    await deleteUserData(db, uid);
    await auth.deleteUser(uid);
    return res.status(200).json({ success: true });
  } catch (error) {
    logEvent('error', 'delete-account.failed', { requestId, uid, message: error.message });
    return res.status(500).json({ error: 'Internal Server Error', requestId });
  }
}
