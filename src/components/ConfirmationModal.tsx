import { AlertCircle, CheckCircle2, Trash2, X } from 'lucide-react';
import type { ConfirmationState } from '../types/directory';

interface ConfirmationModalProps {
  confirmation: ConfirmationState | null;
  onCancel: () => void;
  onConfirm: () => void;
}

export function ConfirmationModal({
  confirmation,
  onCancel,
  onConfirm,
}: ConfirmationModalProps) {
  if (!confirmation) return null;

  let title = '';
  let message = '';
  let confirmLabel = '';
  let confirmClass = 'bg-blue-600 hover:bg-blue-700 text-white';
  let isDelete = false;

  switch (confirmation.type) {
    case 'add': {
      const { name, url, waNumber, folder } = confirmation.values;
      title = 'Konfirmasi Tambah Data';
      message = `Apakah Anda ingin menambahkan data: ${name}, Link: ${url}, WA: ${waNumber || '-'} ke folder ${folder}?`;
      confirmLabel = 'Ya, Tambahkan';
      break;
    }
    case 'edit': {
      const { name, url, waNumber, notes } = confirmation.values;
      title = 'Konfirmasi Simpan Edit';
      message = `Apakah Anda yakin ingin menyimpan perubahan pada data: ${name} (Link: ${url}, WA: ${waNumber || '-'}, Catatan: ${notes || '-'})?`;
      confirmLabel = 'Ya, Simpan Edit';
      break;
    }
    case 'overwrite': {
      const { name, url, waNumber, folder } = confirmation.values;
      title = 'Konfirmasi Timpa Data Lama';
      message = `Apakah Anda yakin ingin menimpa data "${confirmation.targetItemName}" dengan data baru: ${name} (Link: ${url}, WA: ${waNumber || '-'}, Folder: ${folder})?`;
      confirmLabel = 'Ya, Timpa Data';
      confirmClass = 'bg-amber-600 hover:bg-amber-700 text-white';
      break;
    }
    case 'delete': {
      title = 'Konfirmasi Hapus Data';
      message = `Apakah Anda yakin ingin menghapus item: ${confirmation.item.name} (Link: ${confirmation.item.url})?`;
      confirmLabel = 'Ya, Hapus';
      confirmClass = 'bg-rose-600 hover:bg-rose-700 text-white';
      isDelete = true;
      break;
    }
    case 'restore': {
      title = 'Konfirmasi Pulihkan Data';
      message = `Apakah Anda yakin ingin memulihkan item: ${confirmation.log.itemName} (Link: ${confirmation.log.itemUrl}) ke folder ${confirmation.log.folder}?`;
      confirmLabel = 'Ya, Pulihkan';
      confirmClass = 'bg-emerald-600 hover:bg-emerald-700 text-white';
      break;
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
      className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-slate-950/65 backdrop-blur-[2px]"
    >
      <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            {isDelete ? (
              <Trash2 className="w-5 h-5 text-rose-500 shrink-0" />
            ) : confirmation.type === 'overwrite' ? (
              <AlertCircle className="w-5 h-5 text-amber-500 shrink-0" />
            ) : (
              <CheckCircle2 className="w-5 h-5 text-blue-600 dark:text-blue-400 shrink-0" />
            )}
            <h2 id="confirm-modal-title" className="font-display font-semibold text-base text-slate-900 dark:text-slate-100">
              {title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Tutup dialog konfirmasi"
            className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed break-words">
            {message}
          </p>

          <div className="flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onCancel}
              className="px-4 py-2.5 rounded-xl text-sm font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
            >
              Tidak / Batal
            </button>
            <button
              type="button"
              onClick={onConfirm}
              className={`px-4 py-2.5 rounded-xl text-sm font-medium transition-colors ${confirmClass}`}
            >
              {confirmLabel}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
