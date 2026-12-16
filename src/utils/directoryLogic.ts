import type { ActivityLog, DirectoryItem, PendingFormValues } from '../types/directory';

const KNOWN_DOMAIN_MAP: Record<string, string> = {
  'facebook.com': 'Facebook',
  'fb.com': 'Facebook',
  'fb.watch': 'Facebook',
  'maps.google.com': 'Google Maps',
  'maps.app.goo.gl': 'Google Maps',
  'google.com': 'Google',
  'youtube.com': 'YouTube',
  'youtu.be': 'YouTube',
  'instagram.com': 'Instagram',
  'tiktok.com': 'TikTok',
  'wa.me': 'WhatsApp',
  'whatsapp.com': 'WhatsApp',
  'tokopedia.com': 'Tokopedia',
  'shopee.co.id': 'Shopee',
  'shopee.com': 'Shopee',
  'bukalapak.com': 'Bukalapak',
  'blibli.com': 'Blibli',
  'lazada.co.id': 'Lazada',
  'x.com': 'X (Twitter)',
  'twitter.com': 'X (Twitter)',
  'linkedin.com': 'LinkedIn',
  'github.com': 'GitHub',
  'notion.so': 'Notion',
  'drive.google.com': 'Google Drive',
  'docs.google.com': 'Google Docs',
  'sheets.google.com': 'Google Sheets',
  't.me': 'Telegram',
  'telegram.me': 'Telegram',
  'threads.net': 'Threads',
  'olx.co.id': 'OLX',
  'mamikos.com': 'Mamikos',
  'traveloka.com': 'Traveloka',
  'tiket.com': 'Tiket.com',
};

export function ensureHttpProtocol(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

export function extractHostname(rawUrl: string): string {
  const withProto = ensureHttpProtocol(rawUrl);
  if (!withProto) return '';
  try {
    const parsed = new URL(withProto);
    return parsed.hostname.toLowerCase();
  } catch {
    return '';
  }
}

export function cleanDomainPrefixes(hostname: string): string {
  return hostname.replace(/^(m\.|web\.|www\.|mobile\.)+/i, '');
}

export function extractFolderFromUrl(rawUrl: string): string {
  const host = extractHostname(rawUrl);
  if (!host) return 'Umum';

  const cleaned = cleanDomainPrefixes(host);
  const withProto = ensureHttpProtocol(rawUrl);
  try {
    const parsed = new URL(withProto);
    if (cleaned.startsWith('google.') && parsed.pathname.startsWith('/maps')) {
      return 'Google Maps';
    }
  } catch {
    // ignore
  }

  if (KNOWN_DOMAIN_MAP[host]) {
    return KNOWN_DOMAIN_MAP[host];
  }

  if (KNOWN_DOMAIN_MAP[cleaned]) {
    return KNOWN_DOMAIN_MAP[cleaned];
  }

  if (cleaned.startsWith('maps.')) {
    return 'Google Maps';
  }

  // Extract main domain label before public suffix
  const parts = cleaned.split('.').filter(Boolean);
  if (parts.length === 0) return 'Umum';

  let primary = parts[0];
  if (parts.length >= 3 && ['co', 'com', 'net', 'org', 'ac', 'sch', 'go'].includes(parts[parts.length - 2])) {
    primary = parts[parts.length - 3];
  } else if (parts.length >= 2) {
    primary = parts[parts.length - 2];
  }

  if (!primary) return 'Umum';
  return primary.charAt(0).toUpperCase() + primary.slice(1);
}

export function normalizeUrl(rawUrl: string): string {
  const withProto = ensureHttpProtocol(rawUrl);
  if (!withProto) return '';
  try {
    const parsed = new URL(withProto);
    const cleanedHost = cleanDomainPrefixes(parsed.hostname.toLowerCase());
    const pathname = parsed.pathname.replace(/\/+$/, '');
    const search = parsed.search;
    return `${cleanedHost}${pathname}${search}`.toLowerCase();
  } catch {
    return rawUrl.trim().toLowerCase().replace(/\/+$/, '');
  }
}

export function normalizePhoneWA(rawPhone: string): string {
  const digits = rawPhone.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('0')) {
    return `62${digits.slice(1)}`;
  }
  if (digits.startsWith('8')) {
    return `62${digits}`;
  }
  return digits;
}

export function formatWhatsAppUrl(rawPhone: string): string {
  const normalized = normalizePhoneWA(rawPhone);
  return normalized ? `https://wa.me/${normalized}` : '';
}

export function isImageUrl(rawUrl: string): boolean {
  const cleaned = rawUrl.trim().split('?')[0].toLowerCase();
  return /\.(png|jpe?g|webp|gif|svg|avif)$/.test(cleaned);
}

export interface DuplicateMatch {
  item: DirectoryItem;
  reason: 'url' | 'wa' | 'both';
}

export function findDuplicateItem(
  items: DirectoryItem[],
  url: string,
  waNumber: string,
  excludeId?: string,
): DuplicateMatch | null {
  const targetUrl = normalizeUrl(url);
  const targetWa = normalizePhoneWA(waNumber);

  for (const item of items) {
    if (excludeId && item.id === excludeId) continue;

    const urlMatched = Boolean(targetUrl) && normalizeUrl(item.url) === targetUrl;
    const waMatched = Boolean(targetWa) && normalizePhoneWA(item.waNumber) === targetWa;

    if (urlMatched && waMatched) {
      return { item, reason: 'both' };
    }
    if (urlMatched) {
      return { item, reason: 'url' };
    }
    if (waMatched) {
      return { item, reason: 'wa' };
    }
  }
  return null;
}

export function sortItemsPinnedFirst(items: DirectoryItem[]): DirectoryItem[] {
  return [...items].sort((a, b) => {
    if (a.pinned !== b.pinned) {
      return a.pinned ? -1 : 1;
    }
    return b.updatedAt - a.updatedAt;
  });
}

export function filterAndSortItems(
  items: DirectoryItem[],
  query: string,
  activeFolder: string | null,
): DirectoryItem[] {
  const normalizedQuery = query.trim().toLowerCase();
  const normalizedQueryDigits = query.replace(/\D/g, '');

  const filtered = items.filter((item) => {
    if (activeFolder && activeFolder !== 'ALL' && item.folder !== activeFolder) {
      return false;
    }
    if (!normalizedQuery) return true;

    const haystacks = [
      item.name.toLowerCase(),
      item.waNumber.toLowerCase(),
      normalizePhoneWA(item.waNumber),
      item.notes.toLowerCase(),
      item.url.toLowerCase(),
      item.folder.toLowerCase(),
    ];

    if (haystacks.some((h) => h.includes(normalizedQuery))) {
      return true;
    }

    if (normalizedQueryDigits.length >= 3 && normalizePhoneWA(item.waNumber).includes(normalizedQueryDigits)) {
      return true;
    }

    return false;
  });

  return sortItemsPinnedFirst(filtered);
}

export function getFolderSummaries(
  items: DirectoryItem[],
  folderQuery: string,
): Array<{ name: string; count: number }> {
  const counts = new Map<string, number>();
  for (const item of items) {
    const folderName = item.folder.trim() || 'Umum';
    counts.set(folderName, (counts.get(folderName) ?? 0) + 1);
  }

  const q = folderQuery.trim().toLowerCase();
  return Array.from(counts.entries())
    .map(([name, count]) => ({ name, count }))
    .filter((entry) => !q || entry.name.toLowerCase().includes(q))
    .sort((a, b) => a.name.localeCompare(b.name, 'id'));
}

export function formatCardCopyText(item: DirectoryItem): string {
  const lines = [`Nama: ${item.name}`, `Folder: ${item.folder}`, `Link: ${item.url}`];
  if (item.waNumber) {
    lines.push(`WhatsApp: ${normalizePhoneWA(item.waNumber)}`);
  }
  if (item.notes) {
    lines.push(`Catatan: ${item.notes}`);
  }
  return lines.join('\n');
}

export function validateFormValues(values: PendingFormValues): {
  valid: boolean;
  errors: { url?: string; name?: string };
} {
  const errors: { url?: string; name?: string } = {};
  const trimmedUrl = values.url.trim();
  const trimmedName = values.name.trim();

  if (!trimmedUrl) {
    errors.url = 'URL atau link utama wajib diisi.';
  } else {
    const host = extractHostname(trimmedUrl);
    if (!host || !host.includes('.')) {
      errors.url = 'Masukkan format URL yang valid (misal: https://maps.google.com/...).';
    }
  }

  if (!trimmedName) {
    errors.name = 'Nama tempat atau nama orang wajib diisi.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function formatTimestampId(ts: number): string {
  try {
    return new Intl.DateTimeFormat('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(ts));
  } catch {
    return new Date(ts).toLocaleString();
  }
}

export function getDriveFileNameForEmail(email: string): string {
  const cleanEmail = email.trim().toLowerCase().replace(/[^a-z0-9@._+-]/g, '_');
  return `PustakaLink_DB_${cleanEmail || 'akun'}.json`;
}

export interface DirectorySyncState {
  items: DirectoryItem[];
  logs: ActivityLog[];
  deletedIds: Record<string, number>;
}

export interface MergeResult extends DirectorySyncState {
  changedFromLocal: boolean;
}

export function mergeDirectoryDatabases(
  local: DirectorySyncState,
  remote: DirectorySyncState,
): MergeResult {
  const mergedDeletedIds: Record<string, number> = { ...(local.deletedIds ?? {}) };
  for (const [id, deletedAt] of Object.entries(remote.deletedIds ?? {})) {
    if (typeof deletedAt === 'number' && deletedAt > (mergedDeletedIds[id] ?? 0)) {
      mergedDeletedIds[id] = deletedAt;
    }
  }

  const itemMap = new Map<string, DirectoryItem>();
  for (const item of local.items) {
    itemMap.set(item.id, item);
  }
  for (const item of remote.items) {
    const existing = itemMap.get(item.id);
    if (!existing || item.updatedAt > existing.updatedAt) {
      itemMap.set(item.id, item);
    }
  }

  const finalItems: DirectoryItem[] = [];
  for (const item of itemMap.values()) {
    const deletedAt = mergedDeletedIds[item.id];
    if (typeof deletedAt === 'number' && deletedAt >= item.updatedAt) {
      continue;
    }
    if (typeof deletedAt === 'number' && item.updatedAt > deletedAt) {
      delete mergedDeletedIds[item.id];
    }
    finalItems.push(item);
  }

  const logMap = new Map<string, ActivityLog>();
  for (const lg of local.logs) {
    logMap.set(lg.id, lg);
  }
  for (const lg of remote.logs) {
    const existing = logMap.get(lg.id);
    if (!existing) {
      logMap.set(lg.id, lg);
    } else if (existing.action === 'Dihapus' && lg.action === 'Dipulihkan') {
      logMap.set(lg.id, lg);
    }
  }

  const finalLogs = Array.from(logMap.values())
    .sort((a, b) => b.timestamp - a.timestamp)
    .slice(0, 500);

  const sortedFinalItems = sortItemsPinnedFirst(finalItems);
  const localSignature = JSON.stringify({
    items: sortItemsPinnedFirst(local.items).map((i) => `${i.id}:${i.updatedAt}:${i.pinned}`),
    deleted: Object.entries(local.deletedIds ?? {}).sort(),
    logsCount: local.logs.length,
  });
  const mergedSignature = JSON.stringify({
    items: sortedFinalItems.map((i) => `${i.id}:${i.updatedAt}:${i.pinned}`),
    deleted: Object.entries(mergedDeletedIds).sort(),
    logsCount: finalLogs.length,
  });

  return {
    items: sortedFinalItems,
    logs: finalLogs,
    deletedIds: mergedDeletedIds,
    changedFromLocal: localSignature !== mergedSignature,
  };
}

export function buildSheetRowValues(
  action: 'Tambah' | 'Edit' | 'Timpa',
  item: DirectoryItem,
): string[] {
  return [
    new Date(item.updatedAt || Date.now()).toISOString(),
    action,
    item.folder || 'Umum',
    item.name,
    item.waNumber ? normalizePhoneWA(item.waNumber) : '',
    item.url,
    item.notes || '',
    item.pinned ? 'Disematkan' : 'Normal',
  ];
}

