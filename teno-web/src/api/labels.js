import { auth } from '../firebase';

export async function removeLabelMember(labelId, targetUid) {
  const user = auth.currentUser;
  if (!user) throw new Error('No user is currently signed in.');

  const idToken = await user.getIdToken();

  const response = await fetch('/api/removeMember', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${idToken}` },
    body: JSON.stringify({ labelId, targetUid }),
  });

  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(body.error || 'Failed to remove member');
  }
  return body;
}
