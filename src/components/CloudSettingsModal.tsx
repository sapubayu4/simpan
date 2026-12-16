import { useEffect, useState, type FormEvent } from 'react';
import { Check, Copy, Settings, X } from 'lucide-react';
import type { CloudSettings, SheetsMethod } from '../types/directory';
import { APPS_SCRIPT_TEMPLATE } from '../services/googleSheetsBackup';

interface CloudSettingsModalProps {
  isOpen: boolean;
  settings: CloudSettings;
  userEmail: string | null;
  onClose: () => void;
  onSave: (nextSettings: CloudSettings) => void;
  onNotify: (msg: string) => void;
}

export function CloudSettingsModal({
  isOpen,
  settings,
  userEmail,
  onClose,
  onSave,
  onNotify,
}: CloudSettingsModalProps) {
  const [customClientId, setCustomClientId] = useState(settings.customClientId);
  const [appsScriptUrl, setAppsScriptUrl] = useState(settings.appsScriptUrl);
  const [sheetsMethod, setSheetsMethod] = useState<SheetsMethod>(settings.sheetsMethod);
  const [copiedScript, setCopiedScript] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setCustomClientId(settings.customClientId);
    setAppsScriptUrl(settings.appsScriptUrl);
    setSheetsMethod(settings.sheetsMethod);
    setCopiedScript(false);
  }, [isOpen, settings]);

  if (!isOpen) return null;

  const activeSpreadsheetId = userEmail ? settings.spreadsheetIdByEmail[userEmail] : '';

  const handleCopyScript = async () => {
    try {
      await navigator.clipboard.writeText(APPS_SCRIPT_TEMPLATE);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = APPS_SCRIPT_TEMPLATE;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    setCopiedScript(true);
    onNotify('Kode Apps Script berhasil disalin!');
    setTimeout(() => setCopiedScript(false), 2000);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    onSave({
      ...settings,
      customClientId: customClientId.trim(),
      appsScriptUrl: appsScriptUrl.trim(),
      sheetsMethod,
    });
    onNotify('Pengaturan Client ID & Google Sheets disimpan.');
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="cloud-settings-title"
      className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-[2px]"
    >
      <div className="w-full max-w-xl max-h-[90vh] flex flex-col bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <Settings className="w-5 h-5 text-blue-600 dark:text-blue-400 shrink-0" />
            <h2 id="cloud-settings-title" className="font-display font-semibold text-base text-slate-900 dark:text-slate-100">
              Pengaturan Client ID &amp; Google Sheets
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup pengaturan"
            className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 flex flex-col min-h-0">
          <div className="flex-1 overflow-y-auto p-5 space-y-5">
            {/* Custom Google OAuth Client ID */}
            <div className="space-y-1.5">
              <label htmlFor="settings-client-id" className="block text-sm font-medium text-slate-700 dark:text-slate-200">
                Google OAuth Client ID (Opsional / Mode GIS Kustom)
              </label>
              <input
                id="settings-client-id"
                type="text"
                value={customClientId}
                onChange={(e) => setCustomClientId(e.target.value)}
                placeholder="Kosongkan untuk login Google bawaan, atau tempel xxxx.apps.googleusercontent.com"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs font-mono text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Login Google bawaan aplikasi sudah siap pakai. Isi kolom ini hanya jika Anda ingin memakai Google Cloud Client ID milik Anda sendiri.
              </p>
            </div>

            {/* Google Sheets Backup Method */}
            <div className="space-y-2">
              <span className="block text-sm font-medium text-slate-700 dark:text-slate-200">
                Metode Cadangan Tabel Google Sheets (Write-Only)
              </span>
              <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
                {(
                  [
                    { id: 'api', label: 'Sheets API v4' },
                    { id: 'apps_script', label: 'Apps Script' },
                    { id: 'both', label: 'Keduanya' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setSheetsMethod(opt.id)}
                    className={`px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
                      sheetsMethod === opt.id
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              {activeSpreadsheetId && (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Spreadsheet aktif:{' '}
                  <a
                    href={`https://docs.google.com/spreadsheets/d/${activeSpreadsheetId}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-mono text-blue-600 dark:text-blue-400 hover:underline"
                  >
                    {activeSpreadsheetId}
                  </a>
                </p>
              )}
            </div>

            {/* Apps Script Webhook URL */}
            <div className="space-y-1.5">
              <label htmlFor="settings-apps-script" className="block text-sm font-medium text-slate-700 dark:text-slate-200">
                URL Web App Google Apps Script (doPost)
              </label>
              <input
                id="settings-apps-script"
                type="url"
                value={appsScriptUrl}
                onChange={(e) => setAppsScriptUrl(e.target.value)}
                placeholder="https://script.google.com/macros/s/.../exec"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs font-mono text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            {/* Copyable Apps Script Template */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-200">
                  Template Kode Apps Script (doPost) Siap Salin
                </span>
                <button
                  type="button"
                  onClick={handleCopyScript}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200"
                >
                  {copiedScript ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedScript ? 'Tersalin' : 'Salin Kode'}</span>
                </button>
              </div>
              <pre className="p-3 rounded-xl bg-slate-900 text-slate-100 text-[11px] font-mono overflow-x-auto max-h-36 leading-relaxed">
                {APPS_SCRIPT_TEMPLATE}
              </pre>
            </div>

            {/* 4-Step Guide */}
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
              <div className="font-semibold text-slate-900 dark:text-slate-100">
                Panduan Singkat 4 Langkah
              </div>
              <ol className="list-decimal list-inside space-y-1">
                <li>Klik &quot;Masuk dengan Google&quot; di halaman awal untuk langsung memakai Google Drive &amp; Sheets API v4 secara otomatis.</li>
                <li>(Opsional Client ID Kustom) Buat OAuth Client ID tipe Web Application di Google Cloud Console dengan Origin aplikasi ini, lalu tempel di atas.</li>
                <li>(Opsional Apps Script) Buka Google Sheets baru &rarr; Ekstensi &rarr; Apps Script, tempel kode di atas lalu Deploy sebagai Web App (akses: Anyone).</li>
                <li>Tempel URL Web App tersebut ke kolom di atas dan klik Simpan Pengaturan.</li>
              </ol>
            </div>
          </div>

          <div className="px-5 py-3.5 shrink-0 flex items-center justify-end gap-2 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-sm font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700"
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl text-sm font-medium text-white bg-blue-600 hover:bg-blue-700"
            >
              Simpan Pengaturan
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
