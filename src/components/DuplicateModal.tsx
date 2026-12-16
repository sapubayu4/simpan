import { AlertTriangle, X } from 'lucide-react';
import type { DuplicateMatch } from '../utils/directoryLogic';
import { normalizePhoneWA } from '../utils/directoryLogic';

interface DuplicateModalProps {
  match: DuplicateMatch | null;
  onOverwrite: () => void;
  onKeepBoth: () => void;
  onCancelAndHighlight: (existingId: string, folder: string) => void;
}

export function DuplicateModal({
  match,
  onOverwrite,
  onKeepBoth,
  onCancelAndHighlight,
}: DuplicateModalProps) {
  if (!match) return null;

  const { item, reason } = match;
  const reasonLabel =
    reason === 'both'
      ? 'URL Utama dan Nomor WhatsApp'
      : reason === 'url'
        ? 'URL Utama'
        : 'Nomor WhatsApp';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="duplicate-modal-title"
      className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-950/65 backdrop-blur-[2px]"
    >
      <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="w-5 h-5 text-amber-500 shrink-0" />
            <h2 id="duplicate-modal-title" className="font-display font-semibold text-base text-slate-900 dark:text-slate-100">
              Peringatan Data Duplikat
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onCancelAndHighlight(item.id, item.folder)}
            aria-label="Tutup peringatan duplikat"
            className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <p className="text-sm text-slate-600 dark:text-slate-300">
            <span className="font-semibold text-slate-900 dark:text-slate-100">{reasonLabel}</span> yang Anda masukkan sudah terdaftar pada kartu berikut:
          </p>

          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-1.5 text-xs">
            <div className="font-semibold text-sm text-slate-900 dark:text-slate-100">{item.name}</div>
            <div className="text-slate-500 dark:text-slate-400">Folder: {item.folder}</div>
            <div className="font-mono text-blue-600 dark:text-blue-400 break-all">{item.url}</div>
            {item.waNumber && (
              <div className="font-mono text-emerald-700 dark:text-emerald-400">
                WA: {normalizePhoneWA(item.waNumber)}
              </div>
            )}
          </div>

          <div className="flex flex-col gap-2 pt-1">
            <button
              type="button"
              onClick={onOverwrite}
              className="w-full px-4 py-2.5 rounded-xl text-sm font-medium text-white bg-amber-600 hover:bg-amber-700 transition-colors"
            >
              Timpa Data Lama (Overwrite)
            </button>
            <button
              type="button"
              onClick={onKeepBoth}
              className="w-full px-4 py-2.5 rounded-xl text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 transition-colors"
            >
              Tetap Tambahkan (Keep Both)
            </button>
            <button
              type="button"
              onClick={() => onCancelAndHighlight(item.id, item.folder)}
              className="w-full px-4 py-2.5 rounded-xl text-sm font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
            >
              Batal / Lihat Kartu Lama
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
