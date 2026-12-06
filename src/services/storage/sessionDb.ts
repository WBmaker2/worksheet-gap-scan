import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { WorksheetSession } from '../../types/worksheet';

const DB_NAME = 'worksheet-gap-scan-db';
const DB_VERSION = 1;
const SESSIONS_STORE = 'sessions';
const API_KEY_STORAGE_KEY = 'worksheet_gap_scan_gemini_api_key';

interface WorksheetDbSchema extends DBSchema {
  sessions: {
    key: string;
    value: WorksheetSession;
    indexes: { 'by-updatedAt': number };
  };
}

let dbPromise: Promise<IDBPDatabase<WorksheetDbSchema>> | null = null;

function getDb(): Promise<IDBPDatabase<WorksheetDbSchema>> {
  if (!dbPromise) {
    dbPromise = openDB<WorksheetDbSchema>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains(SESSIONS_STORE)) {
          const store = db.createObjectStore(SESSIONS_STORE, { keyPath: 'id' });
          store.createIndex('by-updatedAt', 'updatedAt');
        }
      },
    });
  }
  return dbPromise;
}

export function loadStoredApiKey(): string {
  try {
    return localStorage.getItem(API_KEY_STORAGE_KEY)?.trim() ?? '';
  } catch {
    return '';
  }
}

export function saveStoredApiKey(apiKey: string): void {
  try {
    const trimmed = apiKey.trim();
    if (trimmed) {
      localStorage.setItem(API_KEY_STORAGE_KEY, trimmed);
    } else {
      localStorage.removeItem(API_KEY_STORAGE_KEY);
    }
  } catch {
    // Ignore storage quota / private mode errors
  }
}

export function clearStoredApiKey(): void {
  try {
    localStorage.removeItem(API_KEY_STORAGE_KEY);
  } catch {
    // Ignore
  }
}

export async function saveSession(session: WorksheetSession): Promise<void> {
  try {
    const db = await getDb();
    await db.put(SESSIONS_STORE, {
      ...session,
      updatedAt: Date.now(),
    });
  } catch (err) {
    console.warn('[sessionDb] IndexedDB save skipped:', err);
  }
}

export async function getSession(id: string): Promise<WorksheetSession | undefined> {
  try {
    const db = await getDb();
    return await db.get(SESSIONS_STORE, id);
  } catch {
    return undefined;
  }
}

export async function listSessions(limit = 15): Promise<WorksheetSession[]> {
  try {
    const db = await getDb();
    const all = await db.getAllFromIndex(SESSIONS_STORE, 'by-updatedAt');
    return all.reverse().slice(0, limit);
  } catch {
    return [];
  }
}

export async function deleteSession(id: string): Promise<void> {
  try {
    const db = await getDb();
    await db.delete(SESSIONS_STORE, id);
  } catch {
    // Ignore
  }
}
