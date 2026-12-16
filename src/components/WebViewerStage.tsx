import { AlertCircle, ArrowLeft, ExternalLink } from 'lucide-react';
import type { DirectoryItem } from '../types/directory';

interface WebViewerStageProps {
  item: DirectoryItem;
  onBack: () => void;
}

export function WebViewerStage({ item, onBack }: WebViewerStageProps) {
  return (
    <section
      aria-label={`Penampil web untuk ${item.name}`}
      className="flex-1 flex flex-col min-h-0 bg-white dark:bg-slate-950"
    >
      {/* Top Control Bar */}
      <div className="flex items-center justify-between gap-3 px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-900">
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <button
            type="button"
            onClick={onBack}
            title="Kembali ke Daftar Kartu"
            aria-label="Kembali ke Daftar Kartu"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Kembali</span>
          </button>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-medium text-slate-900 dark:text-slate-100 truncate">
              {item.name}
            </div>
            <div className="text-xs font-mono text-slate-500 dark:text-slate-400 truncate">
              {item.url}
            </div>
          </div>
        </div>

        <a
          href={item.url}
          target="_blank"
          rel="noopener noreferrer"
          title="Buka di Tab Baru"
          aria-label="Buka di Tab Baru"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-blue-600 hover:bg-blue-700 text-white transition-colors whitespace-nowrap shrink-0"
        >
          <ExternalLink className="w-3.5 h-3.5" />
          <span>Tab Baru</span>
        </a>
      </div>

      {/* Automatic X-Frame-Options Guidance Banner */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2 bg-amber-50/90 dark:bg-amber-950/40 border-b border-amber-200/80 dark:border-amber-900/60 text-xs text-amber-900 dark:text-amber-200">
        <div className="flex items-center gap-2 min-w-0">
          <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
          <span>
            Beberapa situs (seperti Google, Facebook, atau YouTube) memblokir tampilan di dalam frame (X-Frame-Options). Jika layar di bawah kosong atau menolak koneksi, buka langsung di tab baru.
          </span>
        </div>
        <a
          href={item.url}
          target="_blank"
          rel="noopener noreferrer"
          className="font-medium underline hover:no-underline whitespace-nowrap shrink-0"
        >
          Buka di Tab Baru
        </a>
      </div>

      {/* Full-pane iframe */}
      <div className="flex-1 min-h-0 relative bg-slate-100 dark:bg-slate-900">
        <iframe
          key={item.id + item.url}
          src={item.url}
          title={item.name}
          className="w-full h-full border-0 bg-white"
          sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
        />
      </div>
    </section>
  );
}
