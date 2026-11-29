import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type {
  A11yPreferences,
  CalendarOverrideRecord,
  CropId,
  CropReminder,
  FarmerProfile,
  ImpactStats,
  InputSavingsReport,
  LanguageCode,
  SavedAdvisoryItem,
  SavedTriageItem,
} from '../types/contract';

export const DB_NAME = 'kisanmitra-db';
export const DB_VERSION = 1;

export type CacheKey = 'weather' | 'soil';
export type SettingKey = 'language' | 'a11y' | 'demoMode' | 'demoProfileId';
export type ImpactEventName =
  | 'advisoriesViewed'
  | 'actionsMarkedDone'
  | 'voiceQueries'
  | 'photoTriages'
  | 'referralsShown'
  | 'helpfulYes'
  | 'helpfulNo';

interface CacheStoreRecord {
  key: CacheKey;
  data: unknown;
  cachedAt: string;
}

interface SettingStoreRecord {
  key: SettingKey;
  value: LanguageCode | A11yPreferences | boolean | string | unknown;
}

interface KisanMitraDB extends DBSchema {
  profile: {
    key: 'current';
    value: FarmerProfile;
  };
  advisories: {
    key: string;
    value: SavedAdvisoryItem;
  };
  triages: {
    key: string;
    value: SavedTriageItem;
  };
  calendarOverrides: {
    key: CropId;
    value: CalendarOverrideRecord;
  };
  reminders: {
    key: string;
    value: CropReminder;
  };
  impact: {
    key: 'stats';
    value: ImpactStats;
  };
  cache: {
    key: CacheKey;
    value: CacheStoreRecord;
  };
  settings: {
    key: SettingKey;
    value: SettingStoreRecord;
  };
}

let dbPromise: Promise<IDBPDatabase<KisanMitraDB>> | null = null;

function getDb(): Promise<IDBPDatabase<KisanMitraDB>> {
  if (typeof indexedDB === 'undefined') {
    return Promise.reject(new Error('IndexedDB is not supported in this environment'));
  }

  if (!dbPromise) {
    dbPromise = openDB<KisanMitraDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('profile')) {
          db.createObjectStore('profile', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('advisories')) {
          db.createObjectStore('advisories', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('triages')) {
          db.createObjectStore('triages', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('calendarOverrides')) {
          db.createObjectStore('calendarOverrides', { keyPath: 'crop' });
        }
        if (!db.objectStoreNames.contains('reminders')) {
          db.createObjectStore('reminders', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('impact')) {
          db.createObjectStore('impact', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('cache')) {
          db.createObjectStore('cache', { keyPath: 'key' });
        }
        if (!db.objectStoreNames.contains('settings')) {
          db.createObjectStore('settings', { keyPath: 'key' });
        }
      },
      terminated() {
        dbPromise = null;
      },
    }).catch((err) => {
      dbPromise = null;
      throw err;
    });
  }

  return dbPromise;
}

function createUniqueId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function sortByCreatedAtDesc<T extends { createdAt: string }>(items: T[]): T[] {
  return [...items].sort((a, b) => {
    const timeA = Date.parse(a.createdAt);
    const timeB = Date.parse(b.createdAt);
    if (Number.isFinite(timeA) && Number.isFinite(timeB) && timeA !== timeB) {
      return timeB - timeA;
    }
    return b.createdAt.localeCompare(a.createdAt);
  });
}

function normalizeImpactStats(raw?: Partial<ImpactStats> | null): ImpactStats {
  return {
    id: 'stats',
    advisoriesViewed: typeof raw?.advisoriesViewed === 'number' ? raw.advisoriesViewed : 0,
    actionsMarkedDone: typeof raw?.actionsMarkedDone === 'number' ? raw.actionsMarkedDone : 0,
    voiceQueries: typeof raw?.voiceQueries === 'number' ? raw.voiceQueries : 0,
    photoTriages: typeof raw?.photoTriages === 'number' ? raw.photoTriages : 0,
    referralsShown: typeof raw?.referralsShown === 'number' ? raw.referralsShown : 0,
    helpfulYes: typeof raw?.helpfulYes === 'number' ? raw.helpfulYes : 0,
    helpfulNo: typeof raw?.helpfulNo === 'number' ? raw.helpfulNo : 0,
    inputSavingsReports: Array.isArray(raw?.inputSavingsReports) ? raw.inputSavingsReports : [],
    updatedAt: typeof raw?.updatedAt === 'string' ? raw.updatedAt : new Date().toISOString(),
  };
}

function clearLocalStorageKeys(): void {
  if (typeof window === 'undefined' || !window.localStorage) {
    return;
  }
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const key = window.localStorage.key(i);
      if (!key) continue;
      if (
        key.startsWith('kisanmitra_') ||
        key.startsWith('kisanmitra-') ||
        key === 'kisanmitra' ||
        key === 'i18nextLng'
      ) {
        keysToRemove.push(key);
      }
    }
    for (const key of keysToRemove) {
      window.localStorage.removeItem(key);
    }
  } catch {
    // Ignore storage access errors in restricted browser contexts
  }
}

export async function getProfile(): Promise<FarmerProfile | null> {
  const db = await getDb();
  const profile = await db.get('profile', 'current');
  return profile ?? null;
}

export async function saveProfile(profile: FarmerProfile): Promise<void> {
  const db = await getDb();
  await db.put('profile', {
    ...profile,
    id: 'current',
    updatedAt: profile.updatedAt || new Date().toISOString(),
  });
}

export async function saveAdvisory(item: SavedAdvisoryItem): Promise<void> {
  const db = await getDb();
  await db.put('advisories', {
    ...item,
    type: 'advisory',
    doneActionIds: Array.isArray(item.doneActionIds) ? [...new Set(item.doneActionIds)] : [],
  });
}

export async function listAdvisories(): Promise<SavedAdvisoryItem[]> {
  const db = await getDb();
  const items = await db.getAll('advisories');
  return sortByCreatedAtDesc(items);
}

export async function updateAdvisoryDoneActions(
  id: string,
  doneActionIds: string[]
): Promise<void> {
  const db = await getDb();
  const tx = db.transaction('advisories', 'readwrite');
  const existing = await tx.store.get(id);
  if (existing) {
    await tx.store.put({
      ...existing,
      doneActionIds: [...new Set(doneActionIds)],
    });
  }
  await tx.done;
}

export async function deleteAdvisory(id: string): Promise<void> {
  const db = await getDb();
  await db.delete('advisories', id);
}

export async function saveTriage(item: SavedTriageItem): Promise<void> {
  const db = await getDb();
  await db.put('triages', {
    ...item,
    type: 'triage',
  });
}

export async function listTriages(): Promise<SavedTriageItem[]> {
  const db = await getDb();
  const items = await db.getAll('triages');
  return sortByCreatedAtDesc(items);
}

export async function deleteTriage(id: string): Promise<void> {
  const db = await getDb();
  await db.delete('triages', id);
}

export async function getCalendarOverrides(
  crop: CropId
): Promise<CalendarOverrideRecord | null> {
  const db = await getDb();
  const record = await db.get('calendarOverrides', crop);
  return record ?? null;
}

export async function saveCalendarOverrides(record: CalendarOverrideRecord): Promise<void> {
  const db = await getDb();
  await db.put('calendarOverrides', {
    ...record,
    updatedAt: record.updatedAt || new Date().toISOString(),
  });
}

export async function listReminders(crop?: CropId): Promise<CropReminder[]> {
  const db = await getDb();
  const all = await db.getAll('reminders');
  const filtered = crop ? all.filter((item) => item.crop === crop) : all;
  return [...filtered].sort((a, b) => {
    const dueCmp = a.dueDate.localeCompare(b.dueDate);
    if (dueCmp !== 0) return dueCmp;
    return b.createdAt.localeCompare(a.createdAt);
  });
}

export async function saveReminder(reminder: CropReminder): Promise<void> {
  const db = await getDb();
  await db.put('reminders', reminder);
}

export async function deleteReminder(id: string): Promise<void> {
  const db = await getDb();
  await db.delete('reminders', id);
}

export async function getImpactStats(): Promise<ImpactStats> {
  const db = await getDb();
  const existing = await db.get('impact', 'stats');
  return normalizeImpactStats(existing);
}

export async function recordImpactEvent(
  event: ImpactEventName,
  savingsNote?: string
): Promise<ImpactStats> {
  const db = await getDb();
  const tx = db.transaction('impact', 'readwrite');
  const existing = await tx.store.get('stats');
  const current = normalizeImpactStats(existing);
  const now = new Date().toISOString();

  const reports: InputSavingsReport[] = [...current.inputSavingsReports];
  const trimmedNote = typeof savingsNote === 'string' ? savingsNote.trim() : '';
  if (trimmedNote.length > 0) {
    reports.unshift({
      id: createUniqueId('savings'),
      note: trimmedNote,
      createdAt: now,
    });
  }

  const next: ImpactStats = {
    ...current,
    [event]: current[event] + 1,
    inputSavingsReports: reports.slice(0, 100),
    updatedAt: now,
  };

  await tx.store.put(next);
  await tx.done;
  return next;
}

export async function getCachedData<T>(
  key: CacheKey
): Promise<{ key: string; data: T; cachedAt: string } | null> {
  const db = await getDb();
  const record = await db.get('cache', key);
  if (!record) return null;
  return {
    key: record.key,
    data: record.data as T,
    cachedAt: record.cachedAt,
  };
}

export async function setCachedData<T>(key: CacheKey, data: T): Promise<void> {
  const db = await getDb();
  await db.put('cache', {
    key,
    data,
    cachedAt: new Date().toISOString(),
  });
}

export async function getSetting<T>(key: SettingKey): Promise<T | null> {
  const db = await getDb();
  const record = await db.get('settings', key);
  if (!record) return null;
  return record.value as T;
}

export async function setSetting<T>(key: SettingKey, value: T): Promise<void> {
  const db = await getDb();
  await db.put('settings', {
    key,
    value,
  });
}

export async function clearAllData(): Promise<void> {
  clearLocalStorageKeys();
  const db = await getDb();
  const tx = db.transaction(
    [
      'profile',
      'advisories',
      'triages',
      'calendarOverrides',
      'reminders',
      'impact',
      'cache',
      'settings',
    ],
    'readwrite'
  );

  await Promise.all([
    tx.objectStore('profile').clear(),
    tx.objectStore('advisories').clear(),
    tx.objectStore('triages').clear(),
    tx.objectStore('calendarOverrides').clear(),
    tx.objectStore('reminders').clear(),
    tx.objectStore('impact').clear(),
    tx.objectStore('cache').clear(),
    tx.objectStore('settings').clear(),
  ]);

  await tx.done;
}
