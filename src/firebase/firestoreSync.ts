import {
  doc,
  setDoc,
  getDoc,
  onSnapshot,
  Unsubscribe
} from 'firebase/firestore';
import { firestore } from './firebaseConfig';
import { AppDatabase } from '../types';

const SYNC_DOC_PATH = 'school_state';
const SYNC_DOC_ID = 'main';

export interface CloudSyncStatus {
  state: 'synced' | 'syncing' | 'offline' | 'error';
  lastSyncedAt: Date | null;
  message?: string;
}

/**
 * Push entire school database to Firestore
 */
export async function pushDatabaseToFirestore(db: AppDatabase): Promise<boolean> {
  try {
    const docRef = doc(firestore, SYNC_DOC_PATH, SYNC_DOC_ID);
    await setDoc(docRef, {
      ...db,
      _cloudUpdatedAt: new Date().toISOString(),
      _version: 'v1.0'
    }, { merge: true });
    return true;
  } catch (err: unknown) {
    console.warn('Failed to push database to Firestore:', err);
    return false;
  }
}

/**
 * Fetch latest database from Firestore
 */
export async function fetchDatabaseFromFirestore(): Promise<AppDatabase | null> {
  try {
    const docRef = doc(firestore, SYNC_DOC_PATH, SYNC_DOC_ID);
    const snap = await getDoc(docRef);
    if (snap.exists()) {
      const data = snap.data() as AppDatabase;
      return data;
    }
    return null;
  } catch (err: unknown) {
    console.warn('Failed to fetch database from Firestore:', err);
    return null;
  }
}

/**
 * Subscribe to real-time changes in Firestore from other devices or sessions
 */
export function subscribeToFirestore(
  onRemoteChange: (remoteDb: AppDatabase) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const docRef = doc(firestore, SYNC_DOC_PATH, SYNC_DOC_ID);

  return onSnapshot(
    docRef,
    (snapshot) => {
      if (snapshot.exists()) {
        const data = snapshot.data() as AppDatabase;
        onRemoteChange(data);
      }
    },
    (err) => {
      console.warn('Firestore subscription error:', err);
      if (onError) onError(err);
    }
  );
}
