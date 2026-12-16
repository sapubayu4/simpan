import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Menu,
  Moon,
  PanelLeftOpen,
  Plus,
  Search,
  Sun,
  X,
} from 'lucide-react';
import type {
  ActivityAction,
  ActivityLog,
  CloudSettings,
  ConfirmationState,
  DirectoryItem,
  GoogleUserProfile,
  PendingFormValues,
  SyncStatus,
  ThemeMode,
} from './types/directory';
import {
  filterAndSortItems,
  findDuplicateItem,
  formatCardCopyText,
  mergeDirectoryDatabases,
  normalizePhoneWA,
  type DirectorySyncState,
  type DuplicateMatch,
} from './utils/directoryLogic';
import {
  clearOfflineWorkspaceAfterMerge,
  getLastRemoteModifiedTime,
  getPendingSyncFlag,
  loadCloudSettings,
  loadSavedTheme,
  loadWorkspaceData,
  saveCloudSettings,
  saveThemePreference,
  saveWorkspaceData,
  setLastRemoteModifiedTime,
  setPendingSyncFlag,
} from './utils/storage';
import {
  getInMemoryAccessToken,
  initFirebaseAuthObserver,
  signInWithGoogleAccount,
  signOutGoogleAccount,
  trySilentRefreshAccessToken,
} from './services/googleAuth';
import {
  downloadDriveDatabase,
  DriveAuthExpiredError,
  fetchMergeAndSaveDrive,
  findDriveDatabaseFile,
  getDriveFileMetadata,
  uploadDriveDatabase,
} from './services/googleDriveSync';
import { backupRowWriteOnlyToSheets } from './services/googleSheetsBackup';
import { AuthGateScreen } from './components/AuthGateScreen';
import { CloudSettingsModal } from './components/CloudSettingsModal';
import { MergeOfflineModal } from './components/MergeOfflineModal';
import { Sidebar } from './components/Sidebar';
import { CardItem } from './components/CardItem';
import { WebViewerStage } from './components/WebViewerStage';
import { ItemFormModal } from './components/ItemFormModal';
import { DuplicateModal } from './components/DuplicateModal';
import { ConfirmationModal } from './components/ConfirmationModal';
import { HistoryModal } from './components/HistoryModal';
import { BackupModal } from './components/BackupModal';

function createId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

type SessionMode = 'gate' | 'offline' | 'google';

export default function App() {
  const [theme, setTheme] = useState<ThemeMode>(() => loadSavedTheme());
  const [cloudSettings, setCloudSettings] = useState<CloudSettings>(() => loadCloudSettings());

  // Auth & Session state
  const [sessionMode, setSessionMode] = useState<SessionMode>('gate');
  const [user, setUser] = useState<GoogleUserProfile | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('offline');
  const driveFileIdRef = useRef<string | null>(null);
  const isSyncingRef = useRef(false);

  // Core data state
  const [items, setItems] = useState<DirectoryItem[]>([]);
  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [deletedIds, setDeletedIds] = useState<Record<string, number>>({});
  const [isLoading, setIsLoading] = useState(false);
  const [storageEngine, setStorageEngine] = useState<'IndexedDB' | 'LocalStorage'>('IndexedDB');
  const [lastSavedAt, setLastSavedAt] = useState<number>(Date.now());

  // Offline -> Google merge prompt
  const [mergePromptOpen, setMergePromptOpen] = useState(false);
  const [offlineCandidateState, setOfflineCandidateState] = useState<DirectorySyncState | null>(null);

  // Dual-pane navigation & search states
  const [isSidebarOpenMobile, setIsSidebarOpenMobile] = useState(false);
  const [isSidebarCollapsedDesktop, setIsSidebarCollapsedDesktop] = useState(false);
  const [folderSearchQuery, setFolderSearchQuery] = useState('');
  const [activeFolder, setActiveFolder] = useState<string>('ALL');
  const [expandedFolders, setExpandedFolders] = useState<Record<string, boolean>>({});
  const [inFolderQueries, setInFolderQueries] = useState<Record<string, string>>({});
  const [mainSearchQuery, setMainSearchQuery] = useState('');
  const [viewerItem, setViewerItem] = useState<DirectoryItem | null>(null);
  const [highlightedCardId, setHighlightedCardId] = useState<string | null>(null);

  // Modals & notifications
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<DirectoryItem | null>(null);
  const [pendingValuesForDup, setPendingValuesForDup] = useState<PendingFormValues | null>(null);
  const [duplicateMatch, setDuplicateMatch] = useState<DuplicateMatch | null>(null);
  const [confirmation, setConfirmation] = useState<ConfirmationState | null>(null);
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [isBackupOpen, setIsBackupOpen] = useState(false);
  const [isCloudSettingsOpen, setIsCloudSettingsOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Keep refs synced for background timers / visibility listeners
  const latestDataRef = useRef<DirectorySyncState>({ items, logs, deletedIds });
  latestDataRef.current = { items, logs, deletedIds };
  const userRef = useRef<GoogleUserProfile | null>(user);
  userRef.current = user;
  const sessionModeRef = useRef<SessionMode>(sessionMode);
  sessionModeRef.current = sessionMode;
  const cloudSettingsRef = useRef<CloudSettings>(cloudSettings);
  cloudSettingsRef.current = cloudSettings;

  // Apply theme class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    saveThemePreference(theme);
  }, [theme]);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = setTimeout(() => setToastMessage(null), 2800);
    return () => clearTimeout(timer);
  }, [toastMessage]);

  useEffect(() => {
    if (!highlightedCardId) return;
    const el = document.getElementById(`card-${highlightedCardId}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    const timer = setTimeout(() => setHighlightedCardId(null), 3200);
    return () => clearTimeout(timer);
  }, [highlightedCardId, activeFolder, viewerItem]);

  // Observe Firebase Auth state (clears token if signed out)
  useEffect(() => {
    return initFirebaseAuthObserver(
      () => {
        // Handled explicitly in sign-in flow so we control token & Drive sync lifecycle
      },
      () => {
        if (sessionModeRef.current === 'google' && userRef.current?.authMode === 'firebase') {
          // Session cleared externally
          setSyncStatus('reauth_needed');
        }
      },
    );
  }, []);

  const getValidAccessToken = useCallback(async (profile: GoogleUserProfile): Promise<string | null> => {
    const existing = getInMemoryAccessToken();
    if (existing) return existing;
    return trySilentRefreshAccessToken(profile, cloudSettingsRef.current.customClientId);
  }, []);

  // Push local changes to Google Drive using Fetch-Merge-Save anti-conflict
  const pushChangesToDrive = useCallback(
    async (
      profile: GoogleUserProfile,
      localState: DirectorySyncState,
    ): Promise<void> => {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        setPendingSyncFlag(profile.email, true);
        setSyncStatus('queued');
        return;
      }

      const token = await getValidAccessToken(profile);
      if (!token) {
        setPendingSyncFlag(profile.email, true);
        setSyncStatus('reauth_needed');
        return;
      }

      if (isSyncingRef.current) {
        setPendingSyncFlag(profile.email, true);
        return;
      }

      isSyncingRef.current = true;
      setSyncStatus('syncing');

      try {
        const result = await fetchMergeAndSaveDrive(
          token,
          profile.email,
          localState,
          driveFileIdRef.current,
        );
        driveFileIdRef.current = result.fileMeta.id;
        setLastRemoteModifiedTime(profile.email, result.fileMeta.modifiedTime);
        setPendingSyncFlag(profile.email, false);
        setSyncStatus('synced');

        if (result.pulledRemoteChanges) {
          setItems(result.mergedState.items);
          setLogs(result.mergedState.logs);
          setDeletedIds(result.mergedState.deletedIds);
          const saved = await saveWorkspaceData(
            result.mergedState.items,
            result.mergedState.logs,
            result.mergedState.deletedIds,
            `account_${profile.email}`,
          );
          setLastSavedAt(saved.savedAt);
          setStorageEngine(saved.storageEngine);
        }
      } catch (err) {
        setPendingSyncFlag(profile.email, true);
        if (err instanceof DriveAuthExpiredError) {
          setSyncStatus('reauth_needed');
        } else {
          setSyncStatus('queued');
        }
      } finally {
        isSyncingRef.current = false;
      }
    },
    [getValidAccessToken],
  );

  // Silent background check for remote changes (visibilitychange, focus, 30s polling)
  const checkRemoteUpdatesAndFlushQueue = useCallback(
    async (forceDownload = false, showToastOnRemoteUpdate = true) => {
      const activeUser = userRef.current;
      if (sessionModeRef.current !== 'google' || !activeUser) return;
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        if (getPendingSyncFlag(activeUser.email)) {
          setSyncStatus('queued');
        }
        return;
      }
      if (isSyncingRef.current) return;

      const hasPendingLocal = getPendingSyncFlag(activeUser.email);
      if (hasPendingLocal) {
        await pushChangesToDrive(activeUser, latestDataRef.current);
        return;
      }

      const token = await getValidAccessToken(activeUser);
      if (!token) {
        setSyncStatus('reauth_needed');
        return;
      }

      isSyncingRef.current = true;
      try {
        let meta = driveFileIdRef.current
          ? await getDriveFileMetadata(token, driveFileIdRef.current)
          : null;
        if (!meta) {
          meta = await findDriveDatabaseFile(token, activeUser.email);
        }
        if (!meta) {
          isSyncingRef.current = false;
          return;
        }

        driveFileIdRef.current = meta.id;
        const knownModTime = getLastRemoteModifiedTime(activeUser.email);
        if (!forceDownload && knownModTime && meta.modifiedTime === knownModTime) {
          setSyncStatus('synced');
          isSyncingRef.current = false;
          return;
        }

        const remoteState = await downloadDriveDatabase(token, meta.id);
        const merged = mergeDirectoryDatabases(latestDataRef.current, remoteState);
        setLastRemoteModifiedTime(activeUser.email, meta.modifiedTime);
        setSyncStatus('synced');

        if (merged.changedFromLocal) {
          setItems(merged.items);
          setLogs(merged.logs);
          setDeletedIds(merged.deletedIds);
          const saved = await saveWorkspaceData(
            merged.items,
            merged.logs,
            merged.deletedIds,
            `account_${activeUser.email}`,
          );
          setLastSavedAt(saved.savedAt);
          setStorageEngine(saved.storageEngine);
          if (showToastOnRemoteUpdate) {
            showToast('Data diperbarui dari perangkat lain');
          }
        }
      } catch (err) {
        if (err instanceof DriveAuthExpiredError) {
          setSyncStatus('reauth_needed');
        }
      } finally {
        isSyncingRef.current = false;
      }
    },
    [getValidAccessToken, pushChangesToDrive, showToast],
  );

  // 30s background polling + visibilitychange + window.focus + online listeners
  useEffect(() => {
    if (sessionMode !== 'google' || !user) return;

    const intervalId = window.setInterval(() => {
      void checkRemoteUpdatesAndFlushQueue(false, true);
    }, 30_000);

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        void checkRemoteUpdatesAndFlushQueue(false, true);
      }
    };

    const handleFocus = () => {
      void checkRemoteUpdatesAndFlushQueue(false, true);
    };

    const handleOnline = () => {
      void checkRemoteUpdatesAndFlushQueue(false, true);
    };

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('focus', handleFocus);
    window.addEventListener('online', handleOnline);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('focus', handleFocus);
      window.removeEventListener('online', handleOnline);
    };
  }, [sessionMode, user, checkRemoteUpdatesAndFlushQueue]);

  // Enter Offline Mode (Layer 1)
  const handleEnterOfflineMode = async () => {
    setAuthNotice(null);
    setUser(null);
    driveFileIdRef.current = null;
    setSessionMode('offline');
    setSyncStatus('offline');
    setIsLoading(true);
    const snapshot = await loadWorkspaceData('offline');
    setItems(snapshot.items);
    setLogs(snapshot.logs);
    setDeletedIds(snapshot.deletedIds);
    setStorageEngine(snapshot.storageEngine);
    setLastSavedAt(snapshot.lastSavedAt);
    setActiveFolder('ALL');
    setViewerItem(null);
    setIsLoading(false);
  };

  // Sign in with Google & Auto-Load Drive Database
  const handleGoogleSignIn = async (selectAccount = false) => {
    setIsSigningIn(true);
    setAuthNotice(null);

    try {
      const { profile, accessToken } = await signInWithGoogleAccount({
        customClientId: cloudSettings.customClientId,
        selectAccount,
      });

      setUser(profile);
      setSessionMode('google');
      setActiveFolder('ALL');
      setViewerItem(null);
      setIsLoading(true);
      setSyncStatus('syncing');
      driveFileIdRef.current = null;

      // 1. Load account local cache first for instant display
      const scopeKey = `account_${profile.email}`;
      const localAccountSnapshot = await loadWorkspaceData(scopeKey);
      let workingState: DirectorySyncState = {
        items: localAccountSnapshot.items,
        logs: localAccountSnapshot.logs,
        deletedIds: localAccountSnapshot.deletedIds,
      };

      // 2. Fetch or create PustakaLink_DB_[email].json on Google Drive
      try {
        const existingFile = await findDriveDatabaseFile(accessToken, profile.email);
        if (existingFile) {
          driveFileIdRef.current = existingFile.id;
          const remoteState = await downloadDriveDatabase(accessToken, existingFile.id);
          const merged = mergeDirectoryDatabases(workingState, remoteState);
          workingState = {
            items: merged.items,
            logs: merged.logs,
            deletedIds: merged.deletedIds,
          };
          setLastRemoteModifiedTime(profile.email, existingFile.modifiedTime);

          if (getPendingSyncFlag(profile.email)) {
            const uploaded = await uploadDriveDatabase(
              accessToken,
              profile.email,
              existingFile.id,
              workingState,
            );
            setLastRemoteModifiedTime(profile.email, uploaded.modifiedTime);
            setPendingSyncFlag(profile.email, false);
          }
        } else {
          const created = await uploadDriveDatabase(
            accessToken,
            profile.email,
            null,
            workingState,
          );
          driveFileIdRef.current = created.id;
          setLastRemoteModifiedTime(profile.email, created.modifiedTime);
          setPendingSyncFlag(profile.email, false);
        }
        setSyncStatus('synced');
      } catch {
        setSyncStatus('queued');
        setPendingSyncFlag(profile.email, true);
      }

      setItems(workingState.items);
      setLogs(workingState.logs);
      setDeletedIds(workingState.deletedIds);
      const saved = await saveWorkspaceData(
        workingState.items,
        workingState.logs,
        workingState.deletedIds,
        scopeKey,
      );
      setLastSavedAt(saved.savedAt);
      setStorageEngine(saved.storageEngine);
      setIsLoading(false);

      // 3. Check if user previously saved items in Offline Mode to offer merge
      const offlineBucket = await loadWorkspaceData('offline');
      const userModifiedOffline =
        offlineBucket.items.length > 0 &&
        offlineBucket.items.some((it) => !it.id.startsWith('seed-') || offlineBucket.items.length !== 4);

      // Also offer merge if offline bucket has any items and Drive DB was empty, or user explicitly created offline items
      if (
        offlineBucket.items.length > 0 &&
        (userModifiedOffline || workingState.items.length === 0)
      ) {
        setOfflineCandidateState({
          items: offlineBucket.items,
          logs: offlineBucket.logs,
          deletedIds: offlineBucket.deletedIds,
        });
        setMergePromptOpen(true);
      } else {
        showToast(`Masuk sebagai ${profile.email}`);
      }
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Login Google dibatalkan atau pop-up diblokir browser. Izinkan pop-up lalu coba lagi.';
      setAuthNotice(msg);
      if (sessionModeRef.current !== 'google') {
        setSessionMode('gate');
      }
      setIsLoading(false);
    } finally {
      setIsSigningIn(false);
    }
  };

  // Merge Offline data into Google Drive database
  const handleConfirmMergeOffline = async () => {
    if (!offlineCandidateState || !user) {
      setMergePromptOpen(false);
      return;
    }

    const merged = mergeDirectoryDatabases(
      { items, logs, deletedIds },
      offlineCandidateState,
    );

    setItems(merged.items);
    setLogs(merged.logs);
    setDeletedIds(merged.deletedIds);
    setMergePromptOpen(false);
    setOfflineCandidateState(null);

    const saved = await saveWorkspaceData(
      merged.items,
      merged.logs,
      merged.deletedIds,
      `account_${user.email}`,
    );
    setLastSavedAt(saved.savedAt);
    setStorageEngine(saved.storageEngine);

    await clearOfflineWorkspaceAfterMerge();
    await pushChangesToDrive(user, {
      items: merged.items,
      logs: merged.logs,
      deletedIds: merged.deletedIds,
    });
    showToast('Data Mode Offline berhasil digabungkan ke Google Drive!');
  };

  // Privacy Logout: immediately clear cards/logs from screen and return to Auth Gate
  const handleLogout = async () => {
    await signOutGoogleAccount();
    setUser(null);
    driveFileIdRef.current = null;
    setItems([]);
    setLogs([]);
    setDeletedIds({});
    setMainSearchQuery('');
    setFolderSearchQuery('');
    setViewerItem(null);
    setIsHistoryOpen(false);
    setIsBackupOpen(false);
    setSyncStatus('offline');
    setSessionMode('gate');
    showToast('Anda telah keluar. Tampilan data dikosongkan demi privasi.');
  };

  // Persist locally + trigger Drive Fetch-Merge-Save + optional Sheets write-only row
  const persistMutation = useCallback(
    async (
      nextItems: DirectoryItem[],
      nextLogs: ActivityLog[],
      nextDeletedIds: Record<string, number>,
      sheetEvent?: { action: 'Tambah' | 'Edit' | 'Timpa'; item: DirectoryItem },
    ) => {
      setItems(nextItems);
      setLogs(nextLogs);
      setDeletedIds(nextDeletedIds);

      const activeUser = userRef.current;
      const scopeKey =
        sessionModeRef.current === 'google' && activeUser
          ? `account_${activeUser.email}`
          : 'offline';

      const result = await saveWorkspaceData(nextItems, nextLogs, nextDeletedIds, scopeKey);
      setLastSavedAt(result.savedAt);
      setStorageEngine(result.storageEngine);

      if (sessionModeRef.current === 'google' && activeUser) {
        void pushChangesToDrive(activeUser, {
          items: nextItems,
          logs: nextLogs,
          deletedIds: nextDeletedIds,
        });

        if (sheetEvent) {
          const token = await getValidAccessToken(activeUser);
          const sheetsRes = await backupRowWriteOnlyToSheets({
            accessToken: token,
            email: activeUser.email,
            settings: cloudSettingsRef.current,
            action: sheetEvent.action,
            item: sheetEvent.item,
          });
          if (sheetsRes.newSpreadsheetId) {
            const updatedSettings: CloudSettings = {
              ...cloudSettingsRef.current,
              spreadsheetIdByEmail: {
                ...cloudSettingsRef.current.spreadsheetIdByEmail,
                [activeUser.email]: sheetsRes.newSpreadsheetId,
              },
            };
            setCloudSettings(updatedSettings);
            saveCloudSettings(updatedSettings);
          }
        }
      } else if (sheetEvent && cloudSettingsRef.current.appsScriptUrl.trim()) {
        // Apps Script webhook works even in offline mode if internet is available
        void backupRowWriteOnlyToSheets({
          accessToken: null,
          email: null,
          settings: {
            ...cloudSettingsRef.current,
            sheetsMethod: 'apps_script',
          },
          action: sheetEvent.action,
          item: sheetEvent.item,
        });
      }
    },
    [getValidAccessToken, pushChangesToDrive],
  );

  const createLog = (action: ActivityAction, item: DirectoryItem): ActivityLog => ({
    id: createId('log'),
    timestamp: Date.now(),
    action,
    itemId: item.id,
    itemName: item.name,
    itemUrl: item.url,
    folder: item.folder,
    snapshot: { ...item },
  });

  const existingFolders = useMemo(() => {
    const set = new Set(items.map((it) => it.folder).filter(Boolean));
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'id'));
  }, [items]);

  const displayedItems = useMemo(
    () => filterAndSortItems(items, mainSearchQuery, activeFolder),
    [items, mainSearchQuery, activeFolder],
  );

  const copyToClipboard = async (text: string, successToast: string) => {
    try {
      await navigator.clipboard.writeText(text);
      showToast(successToast);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      textarea.remove();
      showToast(successToast);
    }
  };

  const handleSelectAllFolders = () => {
    setActiveFolder('ALL');
    setViewerItem(null);
    setIsSidebarOpenMobile(false);
  };

  const handleSelectFolder = (folderName: string) => {
    setActiveFolder(folderName);
    setExpandedFolders((prev) => ({
      ...prev,
      [folderName]: !prev[folderName],
    }));
    setViewerItem(null);
    setIsSidebarOpenMobile(false);
  };

  const handleSelectItemFromSidebar = (item: DirectoryItem) => {
    setActiveFolder(item.folder);
    setViewerItem(null);
    setHighlightedCardId(item.id);
    setIsSidebarOpenMobile(false);
  };

  const handleFormValidSubmit = (values: PendingFormValues) => {
    const match = findDuplicateItem(items, values.url, values.waNumber, editingItem?.id);
    if (match) {
      setPendingValuesForDup(values);
      setDuplicateMatch(match);
      return;
    }

    setIsFormOpen(false);
    if (editingItem) {
      setConfirmation({
        type: 'edit',
        itemId: editingItem.id,
        values,
      });
    } else {
      setConfirmation({
        type: 'add',
        values,
      });
    }
  };

  const handleDuplicateOverwrite = () => {
    if (!duplicateMatch || !pendingValuesForDup) return;
    const target = duplicateMatch.item;
    const values = pendingValuesForDup;
    setDuplicateMatch(null);
    setPendingValuesForDup(null);
    setIsFormOpen(false);
    setConfirmation({
      type: 'overwrite',
      targetItemId: target.id,
      targetItemName: target.name,
      values,
    });
  };

  const handleDuplicateKeepBoth = () => {
    if (!pendingValuesForDup) return;
    const values = pendingValuesForDup;
    setDuplicateMatch(null);
    setPendingValuesForDup(null);
    setIsFormOpen(false);
    if (editingItem) {
      setConfirmation({
        type: 'edit',
        itemId: editingItem.id,
        values,
      });
    } else {
      setConfirmation({
        type: 'add',
        values,
      });
    }
  };

  const handleDuplicateCancelAndHighlight = (existingId: string, folder: string) => {
    setDuplicateMatch(null);
    setPendingValuesForDup(null);
    setIsFormOpen(false);
    setEditingItem(null);
    setViewerItem(null);
    setMainSearchQuery('');
    setActiveFolder(folder);
    setExpandedFolders((prev) => ({ ...prev, [folder]: true }));
    setHighlightedCardId(existingId);
  };

  const handleConfirmAction = async () => {
    if (!confirmation) return;
    const current = confirmation;
    setConfirmation(null);

    if (current.type === 'add') {
      const now = Date.now();
      const newItem: DirectoryItem = {
        id: createId('item'),
        url: current.values.url,
        folder: current.values.folder,
        name: current.values.name,
        waNumber: current.values.waNumber,
        notes: current.values.notes,
        imageDataUrl: current.values.imageDataUrl,
        pinned: false,
        createdAt: now,
        updatedAt: now,
      };
      const nextItems = [newItem, ...items];
      const nextLogs = [createLog('Ditambahkan', newItem), ...logs];
      await persistMutation(nextItems, nextLogs, deletedIds, {
        action: 'Tambah',
        item: newItem,
      });
      setEditingItem(null);
      setActiveFolder(newItem.folder);
      setExpandedFolders((prev) => ({ ...prev, [newItem.folder]: true }));
      setHighlightedCardId(newItem.id);
      showToast(`"${newItem.name}" ditambahkan ke folder ${newItem.folder}.`);
      return;
    }

    if (current.type === 'edit') {
      const now = Date.now();
      let updatedItem: DirectoryItem | null = null;
      const nextItems = items.map((it) => {
        if (it.id !== current.itemId) return it;
        updatedItem = {
          ...it,
          url: current.values.url,
          folder: current.values.folder,
          name: current.values.name,
          waNumber: current.values.waNumber,
          notes: current.values.notes,
          imageDataUrl: current.values.imageDataUrl,
          updatedAt: now,
        };
        return updatedItem;
      });
      if (updatedItem) {
        const finalItem = updatedItem as DirectoryItem;
        const nextLogs = [createLog('Diedit', finalItem), ...logs];
        await persistMutation(nextItems, nextLogs, deletedIds, {
          action: 'Edit',
          item: finalItem,
        });
        if (viewerItem?.id === current.itemId) {
          setViewerItem(finalItem);
        }
        setHighlightedCardId(finalItem.id);
        showToast(`Perubahan pada "${finalItem.name}" disimpan.`);
      }
      setEditingItem(null);
      return;
    }

    if (current.type === 'overwrite') {
      const now = Date.now();
      let overwrittenItem: DirectoryItem | null = null;
      const nextItems = items.map((it) => {
        if (it.id !== current.targetItemId) return it;
        overwrittenItem = {
          ...it,
          url: current.values.url,
          folder: current.values.folder,
          name: current.values.name,
          waNumber: current.values.waNumber,
          notes: current.values.notes,
          imageDataUrl: current.values.imageDataUrl,
          updatedAt: now,
        };
        return overwrittenItem;
      });
      if (overwrittenItem) {
        const finalItem = overwrittenItem as DirectoryItem;
        const nextLogs = [createLog('Ditimpa', finalItem), ...logs];
        await persistMutation(nextItems, nextLogs, deletedIds, {
          action: 'Timpa',
          item: finalItem,
        });
        setActiveFolder(finalItem.folder);
        setHighlightedCardId(finalItem.id);
        showToast(`Data "${finalItem.name}" berhasil ditimpa.`);
      }
      setEditingItem(null);
      return;
    }

    if (current.type === 'delete') {
      const target = current.item;
      const nextItems = items.filter((it) => it.id !== target.id);
      const nextLogs = [createLog('Dihapus', target), ...logs];
      const nextDeletedIds = {
        ...deletedIds,
        [target.id]: Date.now(),
      };
      await persistMutation(nextItems, nextLogs, nextDeletedIds);
      if (viewerItem?.id === target.id) {
        setViewerItem(null);
      }
      showToast(`"${target.name}" telah dihapus.`);
      return;
    }

    if (current.type === 'restore') {
      const now = Date.now();
      const restoredSnapshot: DirectoryItem = {
        ...current.log.snapshot,
        updatedAt: now,
      };
      const alreadyExists = items.some((it) => it.id === restoredSnapshot.id);
      const nextItems = alreadyExists ? items : [restoredSnapshot, ...items];
      const nextLogs = logs.map((lg) =>
        lg.id === current.log.id
          ? { ...lg, action: 'Dipulihkan' as ActivityAction }
          : lg,
      );
      const nextDeletedIds = { ...deletedIds };
      delete nextDeletedIds[restoredSnapshot.id];

      await persistMutation(nextItems, nextLogs, nextDeletedIds);
      setIsHistoryOpen(false);
      setActiveFolder(restoredSnapshot.folder);
      setViewerItem(null);
      setHighlightedCardId(restoredSnapshot.id);
      showToast(`"${restoredSnapshot.name}" berhasil dipulihkan.`);
    }
  };

  const handleTogglePin = async (item: DirectoryItem) => {
    const now = Date.now();
    const nextItems = items.map((it) =>
      it.id === item.id ? { ...it, pinned: !it.pinned, updatedAt: now } : it,
    );
    await persistMutation(nextItems, logs, deletedIds);
    showToast(item.pinned ? `Sematan "${item.name}" dilepas.` : `"${item.name}" disematkan di atas.`);
  };

  const handleReloadFromHistory = (log: ActivityLog) => {
    const activeTarget = items.find((it) => it.id === log.itemId) ?? log.snapshot;
    setIsHistoryOpen(false);
    setActiveFolder(activeTarget.folder);
    setExpandedFolders((prev) => ({ ...prev, [activeTarget.folder]: true }));
    setViewerItem(activeTarget);
    showToast(`Memuat ulang "${activeTarget.name}" di panel kanan.`);
  };

  const handleImportBackup = async (
    importedItems: DirectoryItem[],
    importedLogs: ActivityLog[],
    importedDeletedIds: Record<string, number>,
  ) => {
    await persistMutation(importedItems, importedLogs, importedDeletedIds);
    setActiveFolder('ALL');
    setViewerItem(null);
  };

  const handleSyncNow = async () => {
    if (!user) return;
    if (syncStatus === 'reauth_needed') {
      await handleGoogleSignIn(false);
      return;
    }
    await checkRemoteUpdatesAndFlushQueue(true, true);
    if (getPendingSyncFlag(user.email)) {
      await pushChangesToDrive(user, latestDataRef.current);
    }
    showToast('Sinkronisasi Google Drive selesai.');
  };

  // Auth Gate Screen
  if (sessionMode === 'gate') {
    return (
      <>
        <AuthGateScreen
          theme={theme}
          onToggleTheme={() => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))}
          isSigningIn={isSigningIn}
          authNotice={authNotice}
          hasCustomClientId={Boolean(cloudSettings.customClientId.trim())}
          onGoogleSignIn={() => handleGoogleSignIn(false)}
          onContinueOffline={handleEnterOfflineMode}
          onOpenSettings={() => setIsCloudSettingsOpen(true)}
        />

        <CloudSettingsModal
          isOpen={isCloudSettingsOpen}
          settings={cloudSettings}
          userEmail={null}
          onClose={() => setIsCloudSettingsOpen(false)}
          onSave={(next) => {
            setCloudSettings(next);
            saveCloudSettings(next);
          }}
          onNotify={showToast}
        />

        {toastMessage && (
          <div
            role="status"
            aria-live="polite"
            className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[80] flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-sm font-medium shadow-lg"
          >
            <CheckCircle2 className="w-4 h-4 text-emerald-400 dark:text-emerald-600 shrink-0" />
            <span>{toastMessage}</span>
          </div>
        )}
      </>
    );
  }

  return (
    <div className="h-screen w-full overflow-hidden flex bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Left Static Collapsible Sidebar */}
      <Sidebar
        items={items}
        isOpenMobile={isSidebarOpenMobile}
        isCollapsedDesktop={isSidebarCollapsedDesktop}
        onCloseMobile={() => setIsSidebarOpenMobile(false)}
        onToggleCollapseDesktop={() => setIsSidebarCollapsedDesktop(true)}
        folderSearchQuery={folderSearchQuery}
        onFolderSearchChange={setFolderSearchQuery}
        activeFolder={activeFolder}
        expandedFolders={expandedFolders}
        inFolderQueries={inFolderQueries}
        onSelectAllFolders={handleSelectAllFolders}
        onSelectFolder={handleSelectFolder}
        onInFolderQueryChange={(folderName, q) =>
          setInFolderQueries((prev) => ({ ...prev, [folderName]: q }))
        }
        onSelectItemFromSidebar={handleSelectItemFromSidebar}
        onOpenHistory={() => {
          setIsHistoryOpen(true);
          setIsSidebarOpenMobile(false);
        }}
        onOpenBackup={() => {
          setIsBackupOpen(true);
          setIsSidebarOpenMobile(false);
        }}
        logsCount={logs.length}
        storageEngine={storageEngine}
        lastSavedAt={lastSavedAt}
        user={user}
        syncStatus={syncStatus}
        onSyncNow={handleSyncNow}
        onLogout={handleLogout}
        onSwitchAccount={() => handleGoogleSignIn(true)}
        onSignInFromOffline={() => handleGoogleSignIn(false)}
      />

      {/* Right Dynamic Content Stage */}
      <main className="flex-1 flex flex-col min-w-0 min-h-0 relative">
        {/* Top Workspace Header */}
        <header className="flex items-center justify-between gap-4 px-4 sm:px-6 py-3 border-b border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-slate-900/90 backdrop-blur-xs shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setIsSidebarOpenMobile(true)}
              aria-label="Buka menu folder"
              title="Buka menu folder"
              className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Menu className="w-4 h-4" />
            </button>

            {isSidebarCollapsedDesktop && (
              <button
                type="button"
                onClick={() => setIsSidebarCollapsedDesktop(false)}
                aria-label="Buka panel samping"
                title="Buka panel samping"
                className="hidden lg:inline-flex items-center justify-center w-9 h-9 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <PanelLeftOpen className="w-4 h-4" />
              </button>
            )}

            <div className="min-w-0">
              <h1 className="font-display font-semibold text-base sm:text-lg text-slate-900 dark:text-slate-100 truncate">
                {viewerItem
                  ? viewerItem.name
                  : activeFolder === 'ALL'
                    ? 'Semua Folder'
                    : activeFolder}
              </h1>
              {!viewerItem && (
                <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  {displayedItems.length} item ditampilkan
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))}
              title={theme === 'light' ? 'Aktifkan Mode Gelap' : 'Aktifkan Mode Terang'}
              aria-label={theme === 'light' ? 'Aktifkan Mode Gelap' : 'Aktifkan Mode Terang'}
              className="inline-flex items-center justify-center w-9 h-9 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
            >
              {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>
          </div>
        </header>

        {/* Mode 2: Web Viewer / In-Page Browser vs Mode 1: Card Gallery */}
        {viewerItem ? (
          <WebViewerStage item={viewerItem} onBack={() => setViewerItem(null)} />
        ) : (
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 pb-24">
            <div className="max-w-6xl mx-auto space-y-5">
              {/* Live Instant Search Bar */}
              <div className="relative">
                <label htmlFor="main-instant-search" className="sr-only">
                  Cari nama tempat atau orang, nomor WhatsApp, catatan, atau URL
                </label>
                <Search className="w-5 h-5 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="main-instant-search"
                  type="text"
                  value={mainSearchQuery}
                  onChange={(e) => setMainSearchQuery(e.target.value)}
                  placeholder="Cari nama tempat/orang, nomor WA, catatan, atau URL secara instan..."
                  className="w-full pl-12 pr-11 py-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-sm sm:text-base text-slate-900 dark:text-slate-100 placeholder:text-slate-400 shadow-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                {mainSearchQuery && (
                  <button
                    type="button"
                    onClick={() => setMainSearchQuery('')}
                    aria-label="Hapus kata kunci pencarian"
                    title="Hapus pencarian"
                    className="absolute right-3 top-1/2 -translate-y-1/2 inline-flex items-center justify-center w-8 h-8 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              {/* Loading / Empty / Card Grid */}
              {isLoading ? (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                  {[1, 2, 3].map((idx) => (
                    <div
                      key={idx}
                      className="h-52 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 animate-pulse"
                    />
                  ))}
                </div>
              ) : displayedItems.length === 0 ? (
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-10 text-center max-w-lg mx-auto my-8 space-y-3">
                  <h2 className="font-display font-semibold text-base text-slate-900 dark:text-slate-100">
                    {mainSearchQuery
                      ? 'Tidak ada kartu yang cocok dengan pencarian'
                      : 'Belum ada kartu tersimpan'}
                  </h2>
                  <p className="text-sm text-slate-500 dark:text-slate-400">
                    {mainSearchQuery
                      ? `Coba kata kunci lain atau hapus pencarian "${mainSearchQuery}".`
                      : 'Tambahkan link website, kontak WhatsApp, lokasi Maps, atau catatan pertama Anda sekarang.'}
                  </p>
                  <div className="pt-2 flex items-center justify-center gap-2">
                    {mainSearchQuery && (
                      <button
                        type="button"
                        onClick={() => setMainSearchQuery('')}
                        className="px-4 py-2 rounded-xl text-sm font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700"
                      >
                        Reset Pencarian
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setEditingItem(null);
                        setIsFormOpen(true);
                      }}
                      className="px-4 py-2 rounded-xl text-sm font-medium bg-blue-600 hover:bg-blue-700 text-white"
                    >
                      Tambah Data Baru
                    </button>
                  </div>
                </div>
              ) : (
                <div
                  data-testid="cards-grid"
                  className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 items-stretch"
                >
                  {displayedItems.map((item) => (
                    <CardItem
                      key={item.id}
                      item={item}
                      searchQuery={mainSearchQuery}
                      isHighlighted={highlightedCardId === item.id}
                      onTogglePin={handleTogglePin}
                      onOpenHere={(target) => setViewerItem(target)}
                      onCopyWa={(target) =>
                        copyToClipboard(normalizePhoneWA(target.waNumber), 'Nomor WA tersalin!')
                      }
                      onCopyLink={(target) => copyToClipboard(target.url, 'Link tersalin!')}
                      onCopyAll={(target) =>
                        copyToClipboard(formatCardCopyText(target), 'Semua info kartu tersalin!')
                      }
                      onEdit={(target) => {
                        setEditingItem(target);
                        setIsFormOpen(true);
                      }}
                      onDelete={(target) => setConfirmation({ type: 'delete', item: target })}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* WhatsApp-style Floating Action Button (+) */}
        {!viewerItem && (
          <button
            type="button"
            onClick={() => {
              setEditingItem(null);
              setIsFormOpen(true);
            }}
            title="Tambah link, kontak, atau catatan"
            aria-label="Tambah data baru"
            className="fixed bottom-6 right-6 z-20 inline-flex items-center justify-center w-14 h-14 rounded-full bg-blue-600 hover:bg-blue-700 text-white shadow-lg hover:shadow-xl transition-transform active:scale-95 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-500/40"
          >
            <Plus className="w-6 h-6" />
          </button>
        )}
      </main>

      {/* Modals */}
      <ItemFormModal
        isOpen={isFormOpen}
        editingItem={editingItem}
        existingItems={items}
        existingFolders={existingFolders}
        onClose={() => {
          setIsFormOpen(false);
          setEditingItem(null);
        }}
        onSubmitValid={handleFormValidSubmit}
      />

      <HistoryModal
        isOpen={isHistoryOpen}
        logs={logs}
        activeItems={items}
        onClose={() => setIsHistoryOpen(false)}
        onRequestRestore={(log) => setConfirmation({ type: 'restore', log })}
        onReloadItemView={handleReloadFromHistory}
      />

      <BackupModal
        isOpen={isBackupOpen}
        items={items}
        logs={logs}
        deletedIds={deletedIds}
        storageEngine={storageEngine}
        lastSavedAt={lastSavedAt}
        user={user}
        syncStatus={syncStatus}
        cloudSettings={cloudSettings}
        onSyncNow={handleSyncNow}
        onOpenCloudSettings={() => setIsCloudSettingsOpen(true)}
        onClose={() => setIsBackupOpen(false)}
        onImportBackup={handleImportBackup}
        onNotify={showToast}
      />

      <CloudSettingsModal
        isOpen={isCloudSettingsOpen}
        settings={cloudSettings}
        userEmail={user?.email ?? null}
        onClose={() => setIsCloudSettingsOpen(false)}
        onSave={(next) => {
          setCloudSettings(next);
          saveCloudSettings(next);
        }}
        onNotify={showToast}
      />

      <MergeOfflineModal
        isOpen={mergePromptOpen}
        offlineItemCount={offlineCandidateState?.items.length ?? 0}
        userEmail={user?.email ?? ''}
        onMerge={handleConfirmMergeOffline}
        onSkip={() => {
          setMergePromptOpen(false);
          setOfflineCandidateState(null);
        }}
      />

      <DuplicateModal
        match={duplicateMatch}
        onOverwrite={handleDuplicateOverwrite}
        onKeepBoth={handleDuplicateKeepBoth}
        onCancelAndHighlight={handleDuplicateCancelAndHighlight}
      />

      <ConfirmationModal
        confirmation={confirmation}
        onCancel={() => setConfirmation(null)}
        onConfirm={handleConfirmAction}
      />

      {/* Toast Feedback */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[80] flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-sm font-medium shadow-lg"
        >
          <CheckCircle2 className="w-4 h-4 text-emerald-400 dark:text-emerald-600 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
}
