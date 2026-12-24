import { auth } from '../firebase';
import { fetchJson } from '../lib/fetchJson';

export async function removeLabelMember(labelId, targetUid) {
  const user = auth.currentUser;
  if (!user) throw new Error('No user is currently signed in.');

  const idToken = await user.getIdToken();

  return fetchJson('/api/removeMember', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${idToken}` },
    body: JSON.stringify({ labelId, targetUid }),
  });
}
