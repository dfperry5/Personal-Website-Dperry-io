import { HttpsError, type CallableRequest } from 'firebase-functions/v2/https';
import { db } from '../config/firebase.js';

/**
 * Verifies that the caller is authenticated AND matches the single UID in `config/owner`.
 */
export async function assertOwner(auth: CallableRequest['auth']): Promise<string> {
  if (!auth?.uid) {
    throw new HttpsError('unauthenticated', 'Authentication is required.');
  }

  const ownerDoc = await db.doc('config/owner').get();
  if (!ownerDoc.exists) {
    throw new HttpsError(
      'failed-precondition',
      'Owner configuration (config/owner) has not been provisioned.'
    );
  }

  const ownerUid = ownerDoc.data()?.uid;
  if (typeof ownerUid !== 'string' || !ownerUid || auth.uid !== ownerUid) {
    throw new HttpsError('permission-denied', 'Only the site owner can perform this action.');
  }

  return auth.uid;
}
