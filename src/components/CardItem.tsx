import { useState } from 'react';
import {
  ClipboardCopy,
  Copy,
  ExternalLink,
  Eye,
  Link2,
  MessageCircle,
  Phone,
  Pin,
  SquarePen,
  Trash2,
} from 'lucide-react';
import type { DirectoryItem } from '../types/directory';
import {
  formatTimestampId,
  formatWhatsAppUrl,
  isImageUrl,
  normalizePhoneWA,
} from '../utils/directoryLogic';
import { HighlightText } from './HighlightText';

interface CardItemProps {
  item: DirectoryItem;
  searchQuery: string;
  isHighlighted: boolean;
  onTogglePin: (item: DirectoryItem) => void;
  onOpenHere: (item: DirectoryItem) => void;
  onCopyWa: (item: DirectoryItem) => void;
  onCopyLink: (item: DirectoryItem) => void;
  onCopyAll: (item: DirectoryItem) => void;
  onEdit: (item: DirectoryItem) => void;
  onDelete: (item: DirectoryItem) => void;
}

export function CardItem({
  item,
  searchQuery,
  isHighlighted,
  onTogglePin,
  onOpenHere,
  onCopyWa,
  onCopyLink,
  onCopyAll,
  onEdit,
  onDelete,
}: CardItemProps) {
  const [imageFailed, setImageFailed] = useState(false);

  const previewSrc = item.imageDataUrl || (isImageUrl(item.url) ? item.url : '');
  const showImage = Boolean(previewSrc) && !imageFailed;
  const waHref = formatWhatsAppUrl(item.waNumber);
  const normalizedWaDisplay = item.waNumber ? normalizePhoneWA(item.waNumber) : '';

  return (
    <article
      id={`card-${item.id}`}
      data-testid={`card-item-${item.id}`}
      className={`group relative flex flex-col bg-white dark:bg-slate-900 rounded-xl border transition-shadow duration-150 ${
        isHighlighted
          ? 'border-blue-500 ring-2 ring-blue-500/30 shadow-md'
          : 'border-slate-200 dark:border-slate-800 shadow-xs hover:shadow-sm hover:border-slate-300 dark:hover:border-slate-700'
      }`}
    >
      {/* Pin icon top-right */}
      <button
        type="button"
        onClick={() => onTogglePin(item)}
        title={item.pinned ? `Lepas sematan ${item.name}` : `Sematkan ${item.name}`}
        aria-label={item.pinned ? `Lepas sematan ${item.name}` : `Sematkan ${item.name}`}
        aria-pressed={item.pinned}
        className={`absolute top-3 right-3 z-10 inline-flex items-center justify-center w-8 h-8 rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
          item.pinned
            ? 'bg-blue-600 text-white shadow-xs'
            : 'bg-white/90 dark:bg-slate-800/90 text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 border border-slate-200/80 dark:border-slate-700'
        }`}
      >
        <Pin className={`w-4 h-4 ${item.pinned ? 'fill-current' : ''}`} />
      </button>

      {/* Optional image preview */}
      {showImage && (
        <div className="w-full h-40 overflow-hidden rounded-t-xl bg-slate-100 dark:bg-slate-800 border-b border-slate-100 dark:border-slate-800">
          <img
            src={previewSrc}
            alt={`Pratinjau ${item.name}`}
            referrerPolicy="no-referrer"
            onError={() => setImageFailed(true)}
            className="w-full h-full object-cover"
          />
        </div>
      )}

      {/* Card Body */}
      <div className="p-4 flex-1 flex flex-col gap-2.5">
        <div className="pr-10 space-y-1">
          <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
            <span>{item.folder}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">{formatTimestampId(item.updatedAt)}</span>
          </div>
          <h3 className="font-display font-semibold text-base text-slate-900 dark:text-slate-100 leading-snug">
            <HighlightText text={item.name} query={searchQuery} />
          </h3>
        </div>

        {/* WhatsApp number + dedicated Copy WA icon */}
        {item.waNumber && (
          <div className="flex items-center justify-between gap-2 text-xs text-slate-700 dark:text-slate-300">
            <div className="flex items-center gap-1.5 min-w-0">
              <Phone className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span className="font-mono tabular-nums truncate">
                <HighlightText text={normalizedWaDisplay} query={searchQuery} />
              </span>
            </div>
            <button
              type="button"
              onClick={() => onCopyWa(item)}
              title={`Salin nomor WA ${item.name}`}
              aria-label={`Salin nomor WA ${item.name}`}
              className="inline-flex items-center justify-center w-7 h-7 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
            >
              <Copy className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Primary URL + dedicated Copy Link icon */}
        <div className="flex items-center justify-between gap-2 text-xs">
          <a
            href={item.url}
            target="_blank"
            rel="noopener noreferrer"
            className="font-mono text-blue-600 dark:text-blue-400 hover:underline truncate min-w-0"
          >
            <HighlightText text={item.url} query={searchQuery} />
          </a>
          <button
            type="button"
            onClick={() => onCopyLink(item)}
            title={`Salin link ${item.name}`}
            aria-label={`Salin link ${item.name}`}
            className="inline-flex items-center justify-center w-7 h-7 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
          >
            <Link2 className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Notes */}
        {item.notes && (
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line line-clamp-3">
            <HighlightText text={item.notes} query={searchQuery} />
          </p>
        )}
      </div>

      {/* Bottom Action Bar — ICON-ONLY BUTTONS */}
      <div className="px-3 py-2.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-1">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onOpenHere(item)}
            title="Buka di panel kanan (Open Here)"
            aria-label={`Buka ${item.name} di halaman ini`}
            className="inline-flex items-center justify-center w-9 h-9 rounded-lg text-slate-600 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
          >
            <Eye className="w-4 h-4" />
          </button>

          <a
            href={item.url}
            target="_blank"
            rel="noopener noreferrer"
            title="Buka di tab baru"
            aria-label={`Buka ${item.name} di tab baru`}
            className="inline-flex items-center justify-center w-9 h-9 rounded-lg text-slate-600 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
          >
            <ExternalLink className="w-4 h-4" />
          </a>

          {waHref && (
            <a
              href={waHref}
              target="_blank"
              rel="noopener noreferrer"
              title="Chat langsung via WhatsApp"
              aria-label={`Chat WhatsApp ${item.name}`}
              className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
            >
              <MessageCircle className="w-4 h-4" />
            </a>
          )}

          <button
            type="button"
            onClick={() => onCopyAll(item)}
            title="Salin semua info kartu"
            aria-label={`Salin semua info ${item.name}`}
            className="inline-flex items-center justify-center w-9 h-9 rounded-lg text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
          >
            <ClipboardCopy className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onEdit(item)}
            title="Edit data kartu"
            aria-label={`Edit ${item.name}`}
            className="inline-flex items-center justify-center w-9 h-9 rounded-lg text-slate-600 dark:text-slate-300 hover:text-amber-600 dark:hover:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/40 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
          >
            <SquarePen className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => onDelete(item)}
            title="Hapus kartu"
            aria-label={`Hapus ${item.name}`}
            className="inline-flex items-center justify-center w-9 h-9 rounded-lg text-rose-500 dark:text-rose-400 hover:text-rose-700 dark:hover:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>
    </article>
  );
}
