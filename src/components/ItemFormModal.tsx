import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { AlertTriangle, ImagePlus, Trash2, X } from 'lucide-react';
import type { DirectoryItem, PendingFormValues } from '../types/directory';
import {
  ensureHttpProtocol,
  extractFolderFromUrl,
  findDuplicateItem,
  normalizePhoneWA,
  validateFormValues,
} from '../utils/directoryLogic';
import { compressImageFile, estimateDataUrlKb } from '../utils/imageCompression';

interface ItemFormModalProps {
  isOpen: boolean;
  editingItem: DirectoryItem | null;
  existingItems: DirectoryItem[];
  existingFolders: string[];
  onClose: () => void;
  onSubmitValid: (values: PendingFormValues) => void;
}

export function ItemFormModal({
  isOpen,
  editingItem,
  existingItems,
  existingFolders,
  onClose,
  onSubmitValid,
}: ItemFormModalProps) {
  const [url, setUrl] = useState('');
  const [folder, setFolder] = useState('');
  const [folderManuallyEdited, setFolderManuallyEdited] = useState(false);
  const [name, setName] = useState('');
  const [waNumber, setWaNumber] = useState('');
  const [notes, setNotes] = useState('');
  const [imageDataUrl, setImageDataUrl] = useState('');
  const [isCompressing, setIsCompressing] = useState(false);
  const [compressionNote, setCompressionNote] = useState('');
  const [errors, setErrors] = useState<{ url?: string; name?: string; image?: string }>({});

  useEffect(() => {
    if (!isOpen) return;
    if (editingItem) {
      setUrl(editingItem.url);
      setFolder(editingItem.folder);
      setFolderManuallyEdited(true);
      setName(editingItem.name);
      setWaNumber(editingItem.waNumber);
      setNotes(editingItem.notes);
      setImageDataUrl(editingItem.imageDataUrl);
      setCompressionNote(
        editingItem.imageDataUrl.startsWith('data:')
          ? `Tersimpan (${estimateDataUrlKb(editingItem.imageDataUrl)} KB)`
          : '',
      );
    } else {
      setUrl('');
      setFolder('');
      setFolderManuallyEdited(false);
      setName('');
      setWaNumber('');
      setNotes('');
      setImageDataUrl('');
      setCompressionNote('');
    }
    setErrors({});
  }, [isOpen, editingItem]);

  if (!isOpen) return null;

  const liveDuplicate = findDuplicateItem(existingItems, url, waNumber, editingItem?.id);

  const handleUrlChange = (nextUrl: string) => {
    setUrl(nextUrl);
    if (!folderManuallyEdited) {
      setFolder(nextUrl.trim() ? extractFolderFromUrl(nextUrl) : '');
    }
    if (errors.url) {
      setErrors((prev) => ({ ...prev, url: undefined }));
    }
  };

  const handleImageFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsCompressing(true);
    setErrors((prev) => ({ ...prev, image: undefined }));
    try {
      const result = await compressImageFile(file, 400, 0.7);
      setImageDataUrl(result.dataUrl);
      const kb = Math.max(1, Math.round(result.byteSize / 1024));
      setCompressionNote(`Terkompresi otomatis (${result.width}x${result.height}px · ${kb} KB JPEG)`);
    } catch (err) {
      setErrors((prev) => ({
        ...prev,
        image: err instanceof Error ? err.message : 'Gagal memproses gambar.',
      }));
    } finally {
      setIsCompressing(false);
      e.target.value = '';
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const preparedUrl = ensureHttpProtocol(url);
    const preparedFolder = folder.trim() || extractFolderFromUrl(preparedUrl);

    const candidate: PendingFormValues = {
      url: preparedUrl,
      folder: preparedFolder,
      name: name.trim(),
      waNumber: waNumber.trim(),
      notes: notes.trim(),
      imageDataUrl: imageDataUrl.trim(),
    };

    const validation = validateFormValues(candidate);
    if (!validation.valid) {
      setErrors(validation.errors);
      return;
    }

    onSubmitValid(candidate);
  };

  const waPreview = normalizePhoneWA(waNumber);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="item-form-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-[2px]"
    >
      <div className="w-full max-w-xl max-h-[90vh] flex flex-col bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <h2 id="item-form-title" className="font-display font-semibold text-lg text-slate-900 dark:text-slate-100">
            {editingItem ? 'Edit Data Kartu' : 'Tambah Link, Kontak, atau Tempat'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup form"
            className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="flex-1 overflow-y-auto p-5 space-y-4">
          {liveDuplicate && (
            <div className="flex items-start gap-2.5 p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/70 text-xs text-amber-900 dark:text-amber-200">
              <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              <div>
                <div className="font-semibold">
                  Terdeteksi potensi duplikat ({liveDuplicate.reason === 'both' ? 'URL & Nomor WA' : liveDuplicate.reason === 'url' ? 'URL Utama' : 'Nomor WA'})
                </div>
                <p className="mt-0.5">
                  Sudah ada di kartu <span className="font-medium">{liveDuplicate.item.name}</span> (Folder {liveDuplicate.item.folder}). Saat disimpan, Anda dapat memilih untuk menimpa atau tetap menambahkan.
                </p>
              </div>
            </div>
          )}

          {/* URL Utama */}
          <div className="space-y-1.5">
            <label htmlFor="field-url" className="block text-sm font-medium text-slate-700 dark:text-slate-200">
              URL / Link Utama <span className="text-rose-500">*</span>
            </label>
            <input
              id="field-url"
              type="url"
              required
              value={url}
              onChange={(e) => handleUrlChange(e.target.value)}
              placeholder="https://maps.google.com/... atau https://m.facebook.com/..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-sm font-mono text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            {errors.url && <p className="text-xs text-rose-600 dark:text-rose-400">{errors.url}</p>}
          </div>

          {/* Folder Kategori */}
          <div className="space-y-1.5">
            <label htmlFor="field-folder" className="block text-sm font-medium text-slate-700 dark:text-slate-200">
              Folder Kategori (Otomatis dari Domain, dapat diubah)
            </label>
            <input
              id="field-folder"
              type="text"
              list="existing-folders-list"
              value={folder}
              onChange={(e) => {
                setFolder(e.target.value);
                setFolderManuallyEdited(true);
              }}
              placeholder="Otomatis terdeteksi dari URL (misal: Facebook, Google Maps)"
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <datalist id="existing-folders-list">
              {existingFolders.map((f) => (
                <option key={f} value={f} />
              ))}
            </datalist>
          </div>

          {/* Nama Tempat / Orang */}
          <div className="space-y-1.5">
            <label htmlFor="field-name" className="block text-sm font-medium text-slate-700 dark:text-slate-200">
              Nama Tempat / Nama Orang <span className="text-rose-500">*</span>
            </label>
            <input
              id="field-name"
              type="text"
              required
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (errors.name) setErrors((prev) => ({ ...prev, name: undefined }));
              }}
              placeholder="Contoh: Pak Budi, Bengkel Sinar, Info Kost"
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            {errors.name && <p className="text-xs text-rose-600 dark:text-rose-400">{errors.name}</p>}
          </div>

          {/* Nomor WA */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="field-wa" className="block text-sm font-medium text-slate-700 dark:text-slate-200">
                Nomor WhatsApp / Telepon (Opsional)
              </label>
              {waPreview && (
                <span className="text-xs font-mono text-emerald-600 dark:text-emerald-400">
                  wa.me/{waPreview}
                </span>
              )}
            </div>
            <input
              id="field-wa"
              type="tel"
              value={waNumber}
              onChange={(e) => setWaNumber(e.target.value)}
              placeholder="081234567890 (otomatis dikonversi ke 628...)"
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-sm font-mono text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {/* Catatan */}
          <div className="space-y-1.5">
            <label htmlFor="field-notes" className="block text-sm font-medium text-slate-700 dark:text-slate-200">
              Catatan / Keterangan Tambahan (Opsional)
            </label>
            <textarea
              id="field-notes"
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Alamat lengkap, jam buka, harga, atau detail penting..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 resize-y"
            />
          </div>

          {/* Gambar Preview / Upload Foto */}
          <div className="space-y-2">
            <label htmlFor="field-image-url" className="block text-sm font-medium text-slate-700 dark:text-slate-200">
              URL Gambar atau Unggah Foto (Kompresi Otomatis maks. 400px)
            </label>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                id="field-image-url"
                type="text"
                value={imageDataUrl.startsWith('data:') ? '' : imageDataUrl}
                onChange={(e) => {
                  setImageDataUrl(e.target.value);
                  setCompressionNote('');
                }}
                placeholder="Tempel URL gambar atau unggah dari perangkat..."
                className="flex-1 px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <label className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 cursor-pointer whitespace-nowrap shrink-0 transition-colors">
                <ImagePlus className="w-4 h-4" />
                <span>{isCompressing ? 'Mengompres...' : 'Unggah Foto'}</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleImageFileChange}
                  className="sr-only"
                />
              </label>
            </div>
            {errors.image && <p className="text-xs text-rose-600 dark:text-rose-400">{errors.image}</p>}
            {compressionNote && (
              <p className="text-xs text-slate-500 dark:text-slate-400">{compressionNote}</p>
            )}

            {imageDataUrl && (
              <div className="relative rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-950">
                <img
                  src={imageDataUrl}
                  alt="Pratinjau foto"
                  referrerPolicy="no-referrer"
                  className="w-full max-h-44 object-cover"
                />
                <button
                  type="button"
                  onClick={() => {
                    setImageDataUrl('');
                    setCompressionNote('');
                  }}
                  title="Hapus foto preview"
                  aria-label="Hapus foto preview"
                  className="absolute top-2 right-2 inline-flex items-center justify-center w-8 h-8 rounded-lg bg-slate-900/75 text-white hover:bg-rose-600 transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>

          <div className="pt-2 flex items-center justify-end gap-2.5 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl text-sm font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 transition-colors"
            >
              {editingItem ? 'Lanjutkan Simpan' : 'Lanjutkan Tambah'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
