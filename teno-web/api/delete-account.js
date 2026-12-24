import { getAdminAuth, getAdminDb } from './_lib/admin.js';
import { deleteUserData } from './_lib/deleteUserData.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Unauthorized: Missing or invalid token' });
  }

  const idToken = authHeader.split('Bearer ')[1];

  let auth;
  let db;
  try {
    auth = getAdminAuth();
    db = getAdminDb();
  } catch (error) {
    console.error('Firebase Admin initialization error:', error.message);
    return res.status(500).json({ error: 'Server misconfigured' });
  }

  let decodedToken;
  try {
    decodedToken = await auth.verifyIdToken(idToken, true);
  } catch {
    return res.status(401).json({ error: 'Unauthorized: Invalid token' });
  }

  const uid = decodedToken.uid;
  if (!decodedToken.auth_time || Math.floor(Date.now() / 1000) - decodedToken.auth_time > 300) {
    return res.status(401).json({ error: 'recent-login-required' });
  }

  try {
    await deleteUserData(db, uid);
    await auth.deleteUser(uid);
    return res.status(200).json({ success: true });
  } catch (error) {
    console.error('Error deleting account:', error);
    return res.status(500).json({ error: 'Internal Server Error' });
  }
}
