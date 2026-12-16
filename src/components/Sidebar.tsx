import { useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Cloud,
  CloudOff,
  Database,
  Folder,
  FolderOpen,
  History,
  Layers,
  LogIn,
  LogOut,
  PanelLeftClose,
  RefreshCw,
  Search,
  UserCheck,
  X,
} from 'lucide-react';
import type { DirectoryItem, GoogleUserProfile, SyncStatus } from '../types/directory';
import { getFolderSummaries } from '../utils/directoryLogic';

interface SidebarProps {
  items: DirectoryItem[];
  isOpenMobile: boolean;
  isCollapsedDesktop: boolean;
  onCloseMobile: () => void;
  onToggleCollapseDesktop: () => void;
  folderSearchQuery: string;
  onFolderSearchChange: (q: string) => void;
  activeFolder: string;
  expandedFolders: Record<string, boolean>;
  inFolderQueries: Record<string, string>;
  onSelectAllFolders: () => void;
  onSelectFolder: (folderName: string) => void;
  onInFolderQueryChange: (folderName: string, q: string) => void;
  onSelectItemFromSidebar: (item: DirectoryItem) => void;
  onOpenHistory: () => void;
  onOpenBackup: () => void;
  logsCount: number;
  storageEngine: 'IndexedDB' | 'LocalStorage';
  lastSavedAt: number;
  user: GoogleUserProfile | null;
  syncStatus: SyncStatus;
  onSyncNow: () => void;
  onLogout: () => void;
  onSwitchAccount: () => void;
  onSignInFromOffline: () => void;
}

export function Sidebar({
  items,
  isOpenMobile,
  isCollapsedDesktop,
  onCloseMobile,
  onToggleCollapseDesktop,
  folderSearchQuery,
  onFolderSearchChange,
  activeFolder,
  expandedFolders,
  inFolderQueries,
  onSelectAllFolders,
  onSelectFolder,
  onInFolderQueryChange,
  onSelectItemFromSidebar,
  onOpenHistory,
  onOpenBackup,
  logsCount,
  storageEngine,
  lastSavedAt,
  user,
  syncStatus,
  onSyncNow,
  onLogout,
  onSwitchAccount,
  onSignInFromOffline,
}: SidebarProps) {
  const [avatarFailed, setAvatarFailed] = useState(false);
  const folderSummaries = getFolderSummaries(items, folderSearchQuery);

  const syncLabel = !user
    ? `Offline · ${storageEngine}`
    : syncStatus === 'syncing'
      ? 'Menyinkronkan ke Drive...'
      : syncStatus === 'queued'
        ? 'Menunggu sinkronisasi...'
        : syncStatus === 'reauth_needed'
          ? 'Sesi habis · Ketuk Sync'
          : syncStatus === 'error'
            ? 'Gagal sinkron · Antre lokal'
            : 'Drive & Sheets Aktif';

  const initials = (user?.name || user?.email || 'G')
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');

  return (
    <>
      {isOpenMobile && (
        <div
          className="fixed inset-0 z-30 bg-slate-950/40 backdrop-blur-[1px] lg:hidden"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      <aside
        aria-label="Navigasi folder dan penyimpanan"
        className={`fixed lg:static inset-y-0 left-0 z-40 flex flex-col bg-slate-100/95 dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 transition-transform duration-200 ease-out shrink-0 ${
          isOpenMobile ? 'translate-x-0 w-72' : '-translate-x-full lg:translate-x-0'
        } ${isCollapsedDesktop ? 'lg:hidden' : 'lg:w-72'}`}
      >
        {/* Top brand + collapse control */}
        <div className="flex items-center justify-between gap-2 px-4 py-3.5 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-blue-600 text-white flex items-center justify-center shrink-0">
              <Layers className="w-4 h-4" />
            </div>
            <span className="font-display font-semibold text-base tracking-tight text-slate-900 dark:text-slate-100 truncate">
              PustakaLink
            </span>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={onToggleCollapseDesktop}
              title="Tutup panel samping"
              aria-label="Tutup panel samping"
              className="hidden lg:inline-flex items-center justify-center w-8 h-8 rounded-lg text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
            >
              <PanelLeftClose className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onCloseMobile}
              title="Tutup menu"
              aria-label="Tutup menu"
              className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded-lg text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Search Big Folder (Top) */}
        <div className="p-3 border-b border-slate-200/80 dark:border-slate-800">
          <label htmlFor="search-big-folder" className="sr-only">
            Cari folder kategori
          </label>
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="search-big-folder"
              type="text"
              value={folderSearchQuery}
              onChange={(e) => onFolderSearchChange(e.target.value)}
              placeholder="Cari folder kategori..."
              className="w-full pl-9 pr-8 py-2 text-sm rounded-xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            {folderSearchQuery && (
              <button
                type="button"
                onClick={() => onFolderSearchChange('')}
                aria-label="Hapus pencarian folder"
                title="Hapus pencarian folder"
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Folder List */}
        <nav aria-label="Daftar folder" className="flex-1 overflow-y-auto p-3 space-y-1">
          <button
            type="button"
            onClick={onSelectAllFolders}
            className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap ${
              activeFolder === 'ALL'
                ? 'bg-blue-600 text-white'
                : 'text-slate-700 dark:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-800/80'
            }`}
          >
            <span className="flex items-center gap-2.5 min-w-0">
              <Layers className="w-4 h-4 shrink-0" />
              <span className="truncate">Semua Folder (All)</span>
            </span>
            <span
              className={`text-xs font-mono tabular-nums shrink-0 ${
                activeFolder === 'ALL' ? 'text-blue-100' : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              {items.length}
            </span>
          </button>

          <div className="pt-2 pb-1 px-2 text-xs font-medium text-slate-500 dark:text-slate-400">
            Kategori Domain ({folderSummaries.length})
          </div>

          {folderSummaries.length === 0 ? (
            <p className="px-3 py-4 text-xs text-slate-500 dark:text-slate-400">
              Folder tidak ditemukan.
            </p>
          ) : (
            folderSummaries.map((folder) => {
              const isExpanded = Boolean(expandedFolders[folder.name]);
              const isActive = activeFolder === folder.name;
              const inFolderQuery = inFolderQueries[folder.name] ?? '';
              const folderItems = items
                .filter((it) => it.folder === folder.name)
                .filter((it) => {
                  const q = inFolderQuery.trim().toLowerCase();
                  if (!q) return true;
                  return (
                    it.name.toLowerCase().includes(q) ||
                    it.url.toLowerCase().includes(q) ||
                    it.waNumber.toLowerCase().includes(q)
                  );
                })
                .sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || a.name.localeCompare(b.name, 'id'));

              return (
                <div key={folder.name} className="space-y-1">
                  <button
                    type="button"
                    aria-expanded={isExpanded}
                    onClick={() => onSelectFolder(folder.name)}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-sm transition-colors ${
                      isActive
                        ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 font-medium'
                        : 'text-slate-700 dark:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-800/70'
                    }`}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      {isExpanded ? (
                        <ChevronDown className="w-3.5 h-3.5 shrink-0 text-slate-400" />
                      ) : (
                        <ChevronRight className="w-3.5 h-3.5 shrink-0 text-slate-400" />
                      )}
                      {isActive || isExpanded ? (
                        <FolderOpen className="w-4 h-4 shrink-0 text-blue-600 dark:text-blue-400" />
                      ) : (
                        <Folder className="w-4 h-4 shrink-0 text-slate-400" />
                      )}
                      <span className="truncate">{folder.name}</span>
                    </span>
                    <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                      {folder.count}
                    </span>
                  </button>

                  {isExpanded && (
                    <div className="ml-4 pl-3 border-l border-slate-200 dark:border-slate-800 space-y-1.5 py-1">
                      <div className="relative">
                        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="text"
                          aria-label={`Cari item di dalam folder ${folder.name}`}
                          value={inFolderQuery}
                          onChange={(e) => onInFolderQueryChange(folder.name, e.target.value)}
                          placeholder={`Cari di ${folder.name}...`}
                          className="w-full pl-8 pr-6 py-1.5 text-xs rounded-lg bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                        {inFolderQuery && (
                          <button
                            type="button"
                            onClick={() => onInFolderQueryChange(folder.name, '')}
                            aria-label={`Hapus pencarian di ${folder.name}`}
                            className="absolute right-1.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        )}
                      </div>

                      <div className="space-y-0.5 max-h-48 overflow-y-auto pr-1">
                        {folderItems.length === 0 ? (
                          <p className="text-xs text-slate-400 px-2 py-1">Tidak ada item cocok</p>
                        ) : (
                          folderItems.map((it) => (
                            <button
                              key={it.id}
                              type="button"
                              onClick={() => onSelectItemFromSidebar(it)}
                              title={`Buka atau sorot ${it.name}`}
                              className="w-full text-left px-2.5 py-1.5 rounded-lg text-xs text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800 hover:text-blue-600 dark:hover:text-blue-400 transition-colors truncate block"
                            >
                              {it.name}
                            </button>
                          ))
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </nav>

        {/* Bottom Sidebar Controls & Profile */}
        <div className="p-3 border-t border-slate-200 dark:border-slate-800 space-y-2.5 bg-slate-100/80 dark:bg-slate-900/90">
          {/* Sync Status Line */}
          <div className="px-2 py-1 text-xs flex items-center justify-between gap-2">
            <span
              className={`flex items-center gap-1.5 truncate font-medium ${
                syncStatus === 'queued' || syncStatus === 'reauth_needed'
                  ? 'text-amber-600 dark:text-amber-400'
                  : syncStatus === 'error'
                    ? 'text-rose-600 dark:text-rose-400'
                    : user
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              {user ? <Cloud className="w-3.5 h-3.5 shrink-0" /> : <CloudOff className="w-3.5 h-3.5 shrink-0" />}
              <span className="truncate">{syncLabel}</span>
            </span>

            {user ? (
              <button
                type="button"
                onClick={onSyncNow}
                title="Sync Sekarang"
                aria-label="Sync Sekarang"
                className="inline-flex items-center justify-center w-6 h-6 rounded-md text-slate-500 hover:text-blue-600 dark:text-slate-400 dark:hover:text-blue-400 hover:bg-slate-200/70 dark:hover:bg-slate-800 shrink-0"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${syncStatus === 'syncing' ? 'animate-spin' : ''}`} />
              </button>
            ) : (
              <span className="font-mono tabular-nums text-[11px] text-slate-400 shrink-0">
                {new Date(lastSavedAt).toLocaleTimeString('id-ID', {
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </span>
            )}
          </div>

          {/* History & Cadangan */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onOpenHistory}
              className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors whitespace-nowrap"
            >
              <History className="w-3.5 h-3.5 shrink-0" />
              <span>History</span>
              <span className="font-mono tabular-nums text-slate-400">({logsCount})</span>
            </button>

            <button
              type="button"
              onClick={onOpenBackup}
              className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors whitespace-nowrap"
            >
              <Database className="w-3.5 h-3.5 shrink-0" />
              <span>Cadangan</span>
            </button>
          </div>

          {/* Google User Profile OR Offline Sign-In Prompt */}
          {user ? (
            <div className="pt-2 border-t border-slate-200/80 dark:border-slate-800 space-y-1.5">
              <div className="flex items-center justify-between gap-2 px-1.5 py-1">
                <div className="flex items-center gap-2.5 min-w-0">
                  {user.picture && !avatarFailed ? (
                    <img
                      src={user.picture}
                      alt={user.name}
                      referrerPolicy="no-referrer"
                      onError={() => setAvatarFailed(true)}
                      className="w-8 h-8 rounded-full object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                    />
                  ) : (
                    <div className="w-8 h-8 rounded-full bg-blue-600 text-white text-xs font-semibold flex items-center justify-center shrink-0">
                      {initials}
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {user.name}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {user.email}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={onSwitchAccount}
                    title="Ganti Akun Google"
                    aria-label="Ganti Akun Google"
                    className="inline-flex items-center justify-center w-7 h-7 rounded-lg text-slate-500 hover:text-blue-600 dark:text-slate-400 dark:hover:text-blue-400 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors"
                  >
                    <UserCheck className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={onLogout}
                    title="Logout (Keluar & Kosongkan Layar)"
                    aria-label="Logout"
                    className="inline-flex items-center justify-center w-7 h-7 rounded-lg text-slate-500 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="pt-2 border-t border-slate-200/80 dark:border-slate-800">
              <button
                type="button"
                onClick={onSignInFromOffline}
                className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-medium bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 hover:bg-blue-100 dark:hover:bg-blue-900/60 transition-colors"
              >
                <LogIn className="w-3.5 h-3.5 shrink-0" />
                <span>Masuk dengan Google</span>
              </button>
            </div>
          )}
        </div>
      </aside>
    </>
  );
}
