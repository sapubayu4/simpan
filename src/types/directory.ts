export type ThemeMode = 'light' | 'dark';

export interface DirectoryItem {
  id: string;
  url: string;
  folder: string;
  name: string;
  waNumber: string;
  notes: string;
  imageDataUrl: string;
  pinned: boolean;
  createdAt: number;
  updatedAt: number;
}

export type ActivityAction =
  | 'Ditambahkan'
  | 'Diedit'
  | 'Ditimpa'
  | 'Dihapus'
  | 'Dipulihkan';

export interface ActivityLog {
  id: string;
  timestamp: number;
  action: ActivityAction;
  itemId: string;
  itemName: string;
  itemUrl: string;
  folder: string;
  snapshot: DirectoryItem;
}

export interface DirectoryBackupPayload {
  app: string;
  version: number;
  exportedAt: string;
  items: DirectoryItem[];
  logs: ActivityLog[];
  deletedIds?: Record<string, number>;
}

export interface GoogleUserProfile {
  name: string;
  email: string;
  picture: string;
  authMode: 'firebase' | 'gis';
}

export type SheetsMethod = 'api' | 'apps_script' | 'both';

export interface CloudSettings {
  customClientId: string;
  appsScriptUrl: string;
  spreadsheetIdByEmail: Record<string, string>;
  sheetsMethod: SheetsMethod;
}

export type SyncStatus =
  | 'offline'
  | 'syncing'
  | 'synced'
  | 'queued'
  | 'reauth_needed'
  | 'error';

export type PendingFormValues = {
  url: string;
  folder: string;
  name: string;
  waNumber: string;
  notes: string;
  imageDataUrl: string;
};

export type ConfirmationState =
  | {
      type: 'add';
      values: PendingFormValues;
    }
  | {
      type: 'edit';
      itemId: string;
      values: PendingFormValues;
    }
  | {
      type: 'overwrite';
      targetItemId: string;
      targetItemName: string;
      values: PendingFormValues;
    }
  | {
      type: 'delete';
      item: DirectoryItem;
    }
  | {
      type: 'restore';
      log: ActivityLog;
    };
