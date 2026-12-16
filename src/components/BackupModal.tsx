import { useState, type ChangeEvent } from 'react';
import {
  Cloud,
  Database,
  Download,
  FileCode2,
  FileSpreadsheet,
  RefreshCw,
  Settings,
  Upload,
  X,
} from 'lucide-react';
import type {
  ActivityLog,
  CloudSettings,
  DirectoryItem,
  GoogleUserProfile,
  SyncStatus,
} from '../types/directory';
import { formatTimestampId, getDriveFileNameForEmail } from '../utils/directoryLogic';
import {
  buildCsvExport,
  buildJsonBackupPayload,
  parseJsonBackupPayload,
  triggerFileDownload,
} from '../utils/storage';
import { buildPortableSingleFileHtml } from '../utils/singleFileExport';

interface BackupModalProps {
  isOpen: boolean;
  items: DirectoryItem[];
  logs: ActivityLog[];
  deletedIds: Record<string, number>;
  storageEngine: 'IndexedDB' | 'LocalStorage';
  lastSavedAt: number;
  user: GoogleUserProfile | null;
  syncStatus: SyncStatus;
  cloudSettings: CloudSettings;
  onSyncNow: () => void;
  onOpenCloudSettings: () => void;
  onClose: () => void;
  onImportBackup: (items: DirectoryItem[], logs: ActivityLog[], deletedIds: Record<string, number>) => void;
  onNotify: (message: string) => void;
}

export function BackupModal({
  isOpen,
  items,
  logs,
  deletedIds,
  storageEngine,
  lastSavedAt,
  user,
  syncStatus,
  cloudSettings,
  onSyncNow,
  onOpenCloudSettings,
  onClose,
  onImportBackup,
  onNotify,
}: BackupModalProps) {
  const [importError, setImportError] = useState('');

  if (!isOpen) return null;

  const handleDownloadJson = () => {
    const payload = buildJsonBackupPayload(items, logs, deletedIds);
    triggerFileDownload(
      'Direktori_Link_Kontak_Backup.json',
      JSON.stringify(payload, null, 2),
      'application/json',
    );
    onNotify('Cadangan JSON berhasil diunduh.');
  };

  const handleDownloadCsv = () => {
    const csv = buildCsvExport(items);
    triggerFileDownload('Direktori_Link_Kontak_Tabel.csv', csv, 'text/csv;charset=utf-8;');
    onNotify('Tabel CSV berhasil diunduh.');
  };

  const handleDownloadHtml = () => {
    const html = buildPortableSingleFileHtml(items);
    triggerFileDownload('PustakaLink_SingleFile.html', html, 'text/html;charset=utf-8;');
    onNotify('Versi Single-File HTML berhasil diunduh.');
  };

  const handleUploadJson = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportError('');
    const reader = new FileReader();
    reader.onerror = () => setImportError('Gagal membaca file JSON.');
    reader.onload = () => {
      try {
        const parsed = parseJsonBackupPayload(String(reader.result));
        onImportBackup(parsed.items, parsed.logs, parsed.deletedIds ?? {});
        onNotify(`Berhasil memulihkan ${parsed.items.length} item dari file JSON.`);
        onClose();
      } catch (err) {
        setImportError(err instanceof Error ? err.message : 'File JSON tidak valid.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const spreadsheetId = user?.email ? cloudSettings.spreadsheetIdByEmail[user.email] : '';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="backup-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-[2px]"
    >
      <div className="w-full max-w-lg max-h-[90vh] flex flex-col bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <Database className="w-5 h-5 text-blue-600 dark:text-blue-400 shrink-0" />
            <h2 id="backup-modal-title" className="font-display font-semibold text-base text-slate-900 dark:text-slate-100">
              Sinkronisasi Cloud &amp; Cadangan
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup pengaturan cadangan"
            className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Cloud Sync Status */}
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2.5 text-sm">
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-2 font-medium text-slate-800 dark:text-slate-100">
                <Cloud className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                <span>Google Drive Sync</span>
              </span>
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                {user
                  ? syncStatus === 'syncing'
                    ? 'Menyinkronkan...'
                    : syncStatus === 'queued'
                      ? 'Menunggu sinkronisasi...'
                      : syncStatus === 'reauth_needed'
                        ? 'Sesi perlu diperbarui'
                        : syncStatus === 'error'
                          ? 'Gagal sinkronisasi'
                          : 'Tersinkron Otomatis'
                  : 'Mode Offline (Lokal)'}
              </span>
            </div>

            {user && (
              <div className="text-xs text-slate-500 dark:text-slate-400 space-y-1">
                <div>
                  File Drive: <span className="font-mono text-slate-700 dark:text-slate-300">{getDriveFileNameForEmail(user.email)}</span>
                </div>
                <div>
                  Google Sheets (Write-Only):{' '}
                  {spreadsheetId ? (
                    <a
                      href={`https://docs.google.com/spreadsheets/d/${spreadsheetId}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-blue-600 dark:text-blue-400 hover:underline font-mono"
                    >
                      Buka Spreadsheet Cadangan
                    </a>
                  ) : cloudSettings.appsScriptUrl ? (
                    <span>Apps Script Webhook aktif</span>
                  ) : (
                    <span>Otomatis dibuat saat Tambah/Edit data</span>
                  )}
                </div>
              </div>
            )}

            <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-2">
              {user && (
                <button
                  type="button"
                  onClick={onSyncNow}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-blue-600 hover:bg-blue-700 text-white transition-colors"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${syncStatus === 'syncing' ? 'animate-spin' : ''}`} />
                  <span>Sync Sekarang</span>
                </button>
              )}
              <button
                type="button"
                onClick={onOpenCloudSettings}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
              >
                <Settings className="w-3.5 h-3.5" />
                <span>Pengaturan Client ID &amp; Sheets</span>
              </button>
            </div>
          </div>

          {/* Local storage status summary */}
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-slate-500 dark:text-slate-400">Penyimpanan Lokal Cepat</span>
              <span className="font-medium text-emerald-700 dark:text-emerald-400">{storageEngine} (Aktif)</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500 dark:text-slate-400">Total Kartu / Log Aktivitas</span>
              <span className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                {items.length} item · {logs.length} log
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500 dark:text-slate-400">Tersimpan Terakhir</span>
              <span className="font-mono tabular-nums text-xs text-slate-700 dark:text-slate-300">
                {formatTimestampId(lastSavedAt)}
              </span>
            </div>
          </div>

          {importError && (
            <p className="text-xs text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 rounded-xl px-3 py-2">
              {importError}
            </p>
          )}

          {/* Export / Import actions */}
          <div className="space-y-2.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={handleDownloadJson}
                className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 transition-colors"
              >
                <Download className="w-4 h-4 shrink-0" />
                <span>Unduh Cadangan .JSON</span>
              </button>

              <label className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 cursor-pointer transition-colors">
                <Upload className="w-4 h-4 shrink-0" />
                <span>Impor / Pulihkan .JSON</span>
                <input
                  type="file"
                  accept="application/json,.json"
                  onChange={handleUploadJson}
                  className="sr-only"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={handleDownloadCsv}
                className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 transition-colors"
              >
                <FileSpreadsheet className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                <span>Ekspor Tabel .CSV</span>
              </button>

              <button
                type="button"
                onClick={handleDownloadHtml}
                className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 transition-colors"
              >
                <FileCode2 className="w-4 h-4 shrink-0 text-blue-600 dark:text-blue-400" />
                <span>Unduh Single-File .HTML</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
