import type {
  ActivityLog,
  CloudSettings,
  DirectoryBackupPayload,
  DirectoryItem,
  ThemeMode,
} from '../types/directory';
import { INITIAL_SEED_ITEMS, INITIAL_SEED_LOGS } from './seedData';

const DB_NAME = 'PustakaLinkWorkspaceDB';
const DB_VERSION = 2;
const STORE_ITEMS = 'items';
const STORE_LOGS = 'logs';
const STORE_ACCOUNTS = 'accounts';

const LS_CACHE_KEY = 'pustakalink_local_cache_v1';
const LS_DELETED_KEY = 'pustakalink_deleted_ids_v1';
const LS_INIT_FLAG = 'pustakalink_initialized_v1';
const LS_THEME_KEY = 'pustakalink_theme_v1';
const LS_CLOUD_SETTINGS_KEY = 'pustakalink_cloud_settings_v1';
const LS_PENDING_SYNC_PREFIX = 'pustakalink_pending_sync_v1_';
const LS_LAST_REMOTE_MODIFIED_PREFIX = 'pustakalink_remote_mod_v1_';

export interface LocalWorkspaceSnapshot {
  items: DirectoryItem[];
  logs: ActivityLog[];
  deletedIds: Record<string, number>;
  lastSavedAt: number;
  storageEngine: 'IndexedDB' | 'LocalStorage';
}

interface AccountBucket {
  scopeKey: string;
  items: DirectoryItem[];
  logs: ActivityLog[];
  deletedIds: Record<string, number>;
  lastSavedAt: number;
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB tidak tersedia'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_ITEMS)) {
        db.createObjectStore(STORE_ITEMS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_LOGS)) {
        db.createObjectStore(STORE_LOGS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_ACCOUNTS)) {
        db.createObjectStore(STORE_ACCOUNTS, { keyPath: 'scopeKey' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Gagal membuka IndexedDB'));
  });
}

function readAllFromStore<T>(db: IDBDatabase, storeName: string): Promise<T[]> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const store = tx.objectStore(storeName);
    const req = store.getAll();
    req.onsuccess = () => resolve((req.result as T[]) ?? []);
    req.onerror = () => reject(req.error ?? new Error(`Gagal membaca store ${storeName}`));
  });
}

function readAccountBucket(db: IDBDatabase, scopeKey: string): Promise<AccountBucket | undefined> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_ACCOUNTS, 'readonly');
    const store = tx.objectStore(STORE_ACCOUNTS);
    const req = store.get(scopeKey);
    req.onsuccess = () => resolve(req.result as AccountBucket | undefined);
    req.onerror = () => reject(req.error ?? new Error('Gagal membaca cache akun'));
  });
}

function writeAccountBucket(db: IDBDatabase, bucket: AccountBucket): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_ACCOUNTS, 'readwrite');
    const store = tx.objectStore(STORE_ACCOUNTS);
    store.put(bucket);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Gagal menyimpan cache akun'));
  });
}

function replaceStoreContents<T>(db: IDBDatabase, storeName: string, records: T[]): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    store.clear();
    for (const record of records) {
      store.put(record);
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error(`Gagal menulis store ${storeName}`));
  });
}

function writeLocalStorageMirror(
  scopeKey: string,
  items: DirectoryItem[],
  logs: ActivityLog[],
  deletedIds: Record<string, number>,
  lastSavedAt: number,
): void {
  try {
    if (scopeKey === 'offline') {
      localStorage.setItem(LS_CACHE_KEY, JSON.stringify({ items, logs, lastSavedAt }));
      localStorage.setItem(LS_DELETED_KEY, JSON.stringify(deletedIds));
      localStorage.setItem(LS_INIT_FLAG, '1');
    } else {
      localStorage.setItem(
        `${LS_CACHE_KEY}_${scopeKey}`,
        JSON.stringify({ items, logs, deletedIds, lastSavedAt }),
      );
    }
  } catch {
    // Ignore quota overflow in localStorage mirror when IndexedDB handles larger compressed images
  }
}

function readLocalStorageDeletedIds(): Record<string, number> {
  try {
    const raw = localStorage.getItem(LS_DELETED_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, number>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export async function loadWorkspaceData(scopeKey = 'offline'): Promise<LocalWorkspaceSnapshot> {
  if (scopeKey !== 'offline') {
    try {
      const db = await openDatabase();
      const bucket = await readAccountBucket(db, scopeKey);
      db.close();
      if (bucket) {
        return {
          items: bucket.items ?? [],
          logs: [...(bucket.logs ?? [])].sort((a, b) => b.timestamp - a.timestamp),
          deletedIds: bucket.deletedIds ?? {},
          lastSavedAt: bucket.lastSavedAt ?? Date.now(),
          storageEngine: 'IndexedDB',
        };
      }
    } catch {
      // Fallback to localStorage below
    }

    try {
      const raw = localStorage.getItem(`${LS_CACHE_KEY}_${scopeKey}`);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<AccountBucket>;
        return {
          items: Array.isArray(parsed.items) ? parsed.items : [],
          logs: Array.isArray(parsed.logs) ? [...parsed.logs].sort((a, b) => b.timestamp - a.timestamp) : [],
          deletedIds: parsed.deletedIds && typeof parsed.deletedIds === 'object' ? parsed.deletedIds : {},
          lastSavedAt: parsed.lastSavedAt ?? Date.now(),
          storageEngine: 'LocalStorage',
        };
      }
    } catch {
      // ignore
    }

    return {
      items: [],
      logs: [],
      deletedIds: {},
      lastSavedAt: Date.now(),
      storageEngine: 'IndexedDB',
    };
  }

  // Offline mode bucket
  const initialized = localStorage.getItem(LS_INIT_FLAG) === '1';

  try {
    const db = await openDatabase();
    const [items, logs] = await Promise.all([
      readAllFromStore<DirectoryItem>(db, STORE_ITEMS),
      readAllFromStore<ActivityLog>(db, STORE_LOGS),
    ]);
    db.close();

    const deletedIds = readLocalStorageDeletedIds();

    if (!initialized && items.length === 0 && logs.length === 0) {
      const seededAt = Date.now();
      await saveWorkspaceData(INITIAL_SEED_ITEMS, INITIAL_SEED_LOGS, {}, 'offline');
      return {
        items: INITIAL_SEED_ITEMS,
        logs: [...INITIAL_SEED_LOGS].sort((a, b) => b.timestamp - a.timestamp),
        deletedIds: {},
        lastSavedAt: seededAt,
        storageEngine: 'IndexedDB',
      };
    }

    return {
      items,
      logs: [...logs].sort((a, b) => b.timestamp - a.timestamp),
      deletedIds,
      lastSavedAt: Date.now(),
      storageEngine: 'IndexedDB',
    };
  } catch {
    try {
      const raw = localStorage.getItem(LS_CACHE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as {
          items?: DirectoryItem[];
          logs?: ActivityLog[];
          lastSavedAt?: number;
        };
        return {
          items: Array.isArray(parsed.items) ? parsed.items : [],
          logs: Array.isArray(parsed.logs)
            ? [...parsed.logs].sort((a, b) => b.timestamp - a.timestamp)
            : [],
          deletedIds: readLocalStorageDeletedIds(),
          lastSavedAt: parsed.lastSavedAt ?? Date.now(),
          storageEngine: 'LocalStorage',
        };
      }
    } catch {
      // ignore parse error
    }

    if (!initialized) {
      const seededAt = Date.now();
      writeLocalStorageMirror('offline', INITIAL_SEED_ITEMS, INITIAL_SEED_LOGS, {}, seededAt);
      return {
        items: INITIAL_SEED_ITEMS,
        logs: [...INITIAL_SEED_LOGS].sort((a, b) => b.timestamp - a.timestamp),
        deletedIds: {},
        lastSavedAt: seededAt,
        storageEngine: 'LocalStorage',
      };
    }

    return {
      items: [],
      logs: [],
      deletedIds: {},
      lastSavedAt: Date.now(),
      storageEngine: 'LocalStorage',
    };
  }
}

export async function saveWorkspaceData(
  items: DirectoryItem[],
  logs: ActivityLog[],
  deletedIds: Record<string, number> = {},
  scopeKey = 'offline',
): Promise<{ savedAt: number; storageEngine: 'IndexedDB' | 'LocalStorage' }> {
  const savedAt = Date.now();
  writeLocalStorageMirror(scopeKey, items, logs, deletedIds, savedAt);

  try {
    const db = await openDatabase();
    if (scopeKey === 'offline') {
      await Promise.all([
        replaceStoreContents(db, STORE_ITEMS, items),
        replaceStoreContents(db, STORE_LOGS, logs),
      ]);
    } else {
      await writeAccountBucket(db, {
        scopeKey,
        items,
        logs,
        deletedIds,
        lastSavedAt: savedAt,
      });
    }
    db.close();
    return { savedAt, storageEngine: 'IndexedDB' };
  } catch {
    return { savedAt, storageEngine: 'LocalStorage' };
  }
}

export async function clearOfflineWorkspaceAfterMerge(): Promise<void> {
  await saveWorkspaceData([], [], {}, 'offline');
  try {
    localStorage.setItem(LS_INIT_FLAG, '1');
  } catch {
    // ignore
  }
}

export function loadSavedTheme(): ThemeMode {
  try {
    const val = localStorage.getItem(LS_THEME_KEY);
    if (val === 'dark' || val === 'light') return val;
  } catch {
    // ignore
  }
  return 'light';
}

export function saveThemePreference(theme: ThemeMode): void {
  try {
    localStorage.setItem(LS_THEME_KEY, theme);
  } catch {
    // ignore
  }
}

export function loadCloudSettings(): CloudSettings {
  try {
    const raw = localStorage.getItem(LS_CLOUD_SETTINGS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<CloudSettings>;
      return {
        customClientId: typeof parsed.customClientId === 'string' ? parsed.customClientId : '',
        appsScriptUrl: typeof parsed.appsScriptUrl === 'string' ? parsed.appsScriptUrl : '',
        spreadsheetIdByEmail:
          parsed.spreadsheetIdByEmail && typeof parsed.spreadsheetIdByEmail === 'object'
            ? parsed.spreadsheetIdByEmail
            : {},
        sheetsMethod:
          parsed.sheetsMethod === 'apps_script' ||
          parsed.sheetsMethod === 'both' ||
          parsed.sheetsMethod === 'api'
            ? parsed.sheetsMethod
            : 'api',
      };
    }
  } catch {
    // ignore
  }
  return {
    customClientId: '',
    appsScriptUrl: '',
    spreadsheetIdByEmail: {},
    sheetsMethod: 'api',
  };
}

export function saveCloudSettings(settings: CloudSettings): void {
  try {
    localStorage.setItem(LS_CLOUD_SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignore
  }
}

export function getPendingSyncFlag(email: string): boolean {
  try {
    return localStorage.getItem(`${LS_PENDING_SYNC_PREFIX}${email}`) === '1';
  } catch {
    return false;
  }
}

export function setPendingSyncFlag(email: string, pending: boolean): void {
  try {
    if (pending) {
      localStorage.setItem(`${LS_PENDING_SYNC_PREFIX}${email}`, '1');
    } else {
      localStorage.removeItem(`${LS_PENDING_SYNC_PREFIX}${email}`);
    }
  } catch {
    // ignore
  }
}

export function getLastRemoteModifiedTime(email: string): string {
  try {
    return localStorage.getItem(`${LS_LAST_REMOTE_MODIFIED_PREFIX}${email}`) ?? '';
  } catch {
    return '';
  }
}

export function setLastRemoteModifiedTime(email: string, modifiedTime: string): void {
  try {
    if (modifiedTime) {
      localStorage.setItem(`${LS_LAST_REMOTE_MODIFIED_PREFIX}${email}`, modifiedTime);
    }
  } catch {
    // ignore
  }
}

export function buildJsonBackupPayload(
  items: DirectoryItem[],
  logs: ActivityLog[],
  deletedIds: Record<string, number> = {},
): DirectoryBackupPayload {
  return {
    app: 'PustakaLink',
    version: 2,
    exportedAt: new Date().toISOString(),
    items,
    logs,
    deletedIds,
  };
}

export function parseJsonBackupPayload(rawText: string): DirectoryBackupPayload {
  const parsed = JSON.parse(rawText) as Partial<DirectoryBackupPayload>;
  if (!parsed || !Array.isArray(parsed.items)) {
    throw new Error('Format file cadangan JSON tidak valid (kolom items tidak ditemukan).');
  }
  const cleanItems: DirectoryItem[] = parsed.items
    .filter((it): it is DirectoryItem => Boolean(it && typeof it.id === 'string' && typeof it.name === 'string' && typeof it.url === 'string'))
    .map((it) => ({
      id: it.id,
      url: it.url,
      folder: it.folder || 'Umum',
      name: it.name,
      waNumber: it.waNumber || '',
      notes: it.notes || '',
      imageDataUrl: it.imageDataUrl || '',
      pinned: Boolean(it.pinned),
      createdAt: typeof it.createdAt === 'number' ? it.createdAt : Date.now(),
      updatedAt: typeof it.updatedAt === 'number' ? it.updatedAt : Date.now(),
    }));

  const cleanLogs: ActivityLog[] = Array.isArray(parsed.logs)
    ? parsed.logs.filter((lg): lg is ActivityLog => Boolean(lg && typeof lg.id === 'string' && typeof lg.action === 'string'))
    : [];

  const cleanDeletedIds: Record<string, number> =
    parsed.deletedIds && typeof parsed.deletedIds === 'object' ? parsed.deletedIds : {};

  return {
    app: parsed.app || 'PustakaLink',
    version: typeof parsed.version === 'number' ? parsed.version : 2,
    exportedAt: parsed.exportedAt || new Date().toISOString(),
    items: cleanItems,
    logs: cleanLogs,
    deletedIds: cleanDeletedIds,
  };
}

export function buildCsvExport(items: DirectoryItem[]): string {
  const headers = ['Waktu Diperbarui', 'Folder Kategori', 'Nama Tempat/Orang', 'Nomor WA', 'URL Utama', 'Catatan', 'Status Pin'];
  const escapeCell = (value: string) => `"${value.replace(/"/g, '""')}"`;

  const rows = items.map((item) => [
    new Date(item.updatedAt).toISOString(),
    item.folder,
    item.name,
    item.waNumber,
    item.url,
    item.notes,
    item.pinned ? 'Disematkan' : 'Normal',
  ]);

  return [headers, ...rows].map((row) => row.map((cell) => escapeCell(String(cell ?? ''))).join(',')).join('\n');
}

export function triggerFileDownload(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
