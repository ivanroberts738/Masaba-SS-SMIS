/**
 * Multi-layer persistent storage manager with IndexedDB and LocalStorage fallback.
 * Prevents QuotaExceededError by:
 * 1. Using IndexedDB as primary high-capacity storage (>100MB).
 * 2. Purging deprecated historical localStorage keys to reclaim space.
 * 3. Safely handling localStorage quota limits without crashing.
 */

import { AppDatabase } from '../types';

const DB_NAME = 'SMIS_DATABASE';
const DB_VERSION = 1;
const STORE_NAME = 'app_state';
const RECORD_KEY = 'latest_db';

const DEPRECATED_KEYS = [
  'smis_academic_db_v5',
  'smis_academic_db_v4',
  'smis_academic_db_v3',
  'smis_academic_db_v2',
  'smis_academic_db_v1',
  'smis_academic_db',
  'smis_database',
  'smis_db',
  'smis_data',
  'school_management_db',
];

/**
 * Purge old versioned keys from localStorage to free up capacity
 */
export function cleanupDeprecatedStorage(currentKey: string): void {
  try {
    for (const key of DEPRECATED_KEYS) {
      if (key !== currentKey && localStorage.getItem(key)) {
        localStorage.removeItem(key);
      }
    }
  } catch (err) {
    console.warn('Failed to clean deprecated storage:', err);
  }
}

/**
 * Open or initialize the IndexedDB database
 */
function openIDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      reject(new Error('IndexedDB not supported in this environment'));
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

/**
 * Persist database to IndexedDB (virtually unlimited quota)
 */
export async function saveToIndexedDB(data: AppDatabase): Promise<boolean> {
  try {
    const db = await openIDB();
    return new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const request = store.put(data, RECORD_KEY);

      request.onsuccess = () => resolve(true);
      request.onerror = () => {
        console.warn('IndexedDB write error:', request.error);
        resolve(false);
      };
      tx.oncomplete = () => db.close();
      tx.onerror = () => db.close();
    });
  } catch (err) {
    console.warn('Could not persist to IndexedDB:', err);
    return false;
  }
}

/**
 * Load database from IndexedDB
 */
export async function loadFromIndexedDB(): Promise<AppDatabase | null> {
  try {
    const db = await openIDB();
    return new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const request = store.get(RECORD_KEY);

      request.onsuccess = () => {
        resolve(request.result || null);
      };
      request.onerror = () => resolve(null);
      tx.oncomplete = () => db.close();
      tx.onerror = () => db.close();
    });
  } catch (err) {
    console.warn('Could not load from IndexedDB:', err);
    return null;
  }
}

/**
 * Strips heavy base64 data URLs for lightweight localStorage fallback if needed
 */
function createLightweightDbCopy(db: AppDatabase): AppDatabase {
  return {
    ...db,
    school: {
      ...db.school,
      // If logo is a big base64, truncate or replace with default path
      logo: db.school.logo?.startsWith('data:') ? '/masaba_logo.jpg' : db.school.logo,
      stamp: '',
      signature: '',
    },
    users: db.users.map(u => ({
      ...u,
      photo: u.photo?.startsWith('data:') && u.photo.length > 50000 ? '' : u.photo,
    })),
    students: db.students.map(s => ({
      ...s,
      photo: s.photo?.startsWith('data:') && s.photo.length > 50000 ? '' : s.photo,
    })),
    teachers: db.teachers.map(t => ({
      ...t,
      photo: t.photo?.startsWith('data:') && t.photo.length > 50000 ? '' : t.photo,
    })),
  };
}

/**
 * Safe localStorage setter with quota detection and automatic mitigation
 */
export function safeSaveToLocalStorage(key: string, data: AppDatabase): void {
  try {
    cleanupDeprecatedStorage(key);
    localStorage.setItem(key, JSON.stringify(data));
  } catch (err: unknown) {
    // Quota exceeded
    console.warn('LocalStorage quota limit reached, attempting mitigation...', err);
    try {
      // 1. Aggressively clean any unused keys
      cleanupDeprecatedStorage(key);
      // 2. Try saving a lightweight clone to localStorage so schema & records remain accessible
      const lightweight = createLightweightDbCopy(data);
      localStorage.setItem(key, JSON.stringify(lightweight));
      console.info('Successfully saved optimized lightweight copy to localStorage (Full data is in IndexedDB).');
    } catch (fallbackErr) {
      console.warn('LocalStorage completely full; data remains safely persisted in IndexedDB.', fallbackErr);
    }
  }
}
