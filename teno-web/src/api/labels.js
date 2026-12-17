import { auth } from '../firebase';

export async function removeLabelMember(labelId, targetUid) {
  const user = auth.currentUser;
  if (!user) throw new Error('No user is currently signed in.');

  const idToken = await user.getIdToken();

  const response = await fetch('/api/removeMember', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ labelId, targetUid, idToken }),
  });

  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(body.error || 'Failed to remove member');
  }
  return body;
}
