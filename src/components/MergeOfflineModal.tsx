import { CloudUpload, X } from 'lucide-react';

interface MergeOfflineModalProps {
  isOpen: boolean;
  offlineItemCount: number;
  userEmail: string;
  onMerge: () => void;
  onSkip: () => void;
}

export function MergeOfflineModal({
  isOpen,
  offlineItemCount,
  userEmail,
  onMerge,
  onSkip,
}: MergeOfflineModalProps) {
  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="merge-offline-title"
      className="fixed inset-0 z-[75] flex items-center justify-center p-4 bg-slate-950/65 backdrop-blur-[2px]"
    >
      <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <CloudUpload className="w-5 h-5 text-blue-600 dark:text-blue-400 shrink-0" />
            <h2 id="merge-offline-title" className="font-display font-semibold text-base text-slate-900 dark:text-slate-100">
              Gabungkan Data Mode Offline?
            </h2>
          </div>
          <button
            type="button"
            onClick={onSkip}
            aria-label="Tutup dialog gabung data"
            className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            Ditemukan <span className="font-semibold text-slate-900 dark:text-slate-100">{offlineItemCount} kartu</span> tersimpan di Mode Offline pada perangkat ini. Apakah Anda ingin menggabungkannya ke database Google Drive akun{' '}
            <span className="font-mono text-xs text-blue-600 dark:text-blue-400">{userEmail}</span>?
          </p>

          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={onMerge}
              className="w-full px-4 py-2.5 rounded-xl text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 transition-colors"
            >
              Ya, Gabungkan ke Google Drive
            </button>
            <button
              type="button"
              onClick={onSkip}
              className="w-full px-4 py-2.5 rounded-xl text-sm font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
            >
              Gunakan Data Google Drive Saja
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
