import { History, RefreshCw, RotateCcw, X } from 'lucide-react';
import type { ActivityLog, DirectoryItem } from '../types/directory';
import { formatTimestampId } from '../utils/directoryLogic';

interface HistoryModalProps {
  isOpen: boolean;
  logs: ActivityLog[];
  activeItems: DirectoryItem[];
  onClose: () => void;
  onRequestRestore: (log: ActivityLog) => void;
  onReloadItemView: (log: ActivityLog) => void;
}

export function HistoryModal({
  isOpen,
  logs,
  activeItems,
  onClose,
  onRequestRestore,
  onReloadItemView,
}: HistoryModalProps) {
  if (!isOpen) return null;

  const activeIds = new Set(activeItems.map((it) => it.id));

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="history-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-[2px]"
    >
      <div className="w-full max-w-2xl max-h-[85vh] flex flex-col bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <History className="w-5 h-5 text-blue-600 dark:text-blue-400 shrink-0" />
            <div>
              <h2 id="history-modal-title" className="font-display font-semibold text-base text-slate-900 dark:text-slate-100">
                History &amp; Log Aktivitas
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {logs.length} catatan aktivitas tersimpan secara lokal
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup riwayat aktivitas"
            className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
          {logs.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
              Belum ada riwayat aktivitas yang tercatat.
            </div>
          ) : (
            logs.map((log) => {
              const isDeletedLog = log.action === 'Dihapus' && !activeIds.has(log.itemId);
              const actionColor =
                log.action === 'Dihapus'
                  ? 'text-rose-600 dark:text-rose-400'
                  : log.action === 'Dipulihkan'
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : log.action === 'Ditimpa' || log.action === 'Diedit'
                      ? 'text-amber-600 dark:text-amber-400'
                      : 'text-blue-600 dark:text-blue-400';

              return (
                <div
                  key={log.id}
                  className="px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5 text-xs">
                      <span className={`font-semibold ${actionColor}`}>{log.action}</span>
                      <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">·</span>
                      <span className="text-slate-500 dark:text-slate-400">{log.folder}</span>
                      <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">·</span>
                      <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                        {formatTimestampId(log.timestamp)}
                      </span>
                    </div>
                    <div className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                      {log.itemName}
                    </div>
                    <div className="text-xs font-mono text-slate-500 dark:text-slate-400 truncate">
                      {log.itemUrl}
                    </div>
                  </div>

                  {/* Condition 1: Dihapus -> Restore button; Condition 2: Ditambahkan/Diedit/Ditimpa/Dipulihkan -> Reload icon ONLY */}
                  <div className="shrink-0">
                    {isDeletedLog ? (
                      <button
                        type="button"
                        onClick={() => onRequestRestore(log)}
                        title={`Pulihkan ${log.itemName}`}
                        aria-label={`Restore ${log.itemName}`}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 transition-colors whitespace-nowrap"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Restore</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onReloadItemView(log)}
                        title={`Muat ulang / buka tampilan ${log.itemName}`}
                        aria-label={`Muat ulang ${log.itemName}`}
                        className="inline-flex items-center justify-center w-9 h-9 rounded-lg text-slate-600 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/50 border border-slate-200 dark:border-slate-700 transition-colors"
                      >
                        <RefreshCw className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
