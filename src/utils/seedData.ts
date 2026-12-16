import type { ActivityLog, DirectoryItem } from '../types/directory';

const now = Date.now();

export const INITIAL_SEED_ITEMS: DirectoryItem[] = [
  {
    id: 'seed-1',
    url: 'https://maps.google.com/?q=Bengkel+Sinar+Mandiri+Jakarta',
    folder: 'Google Maps',
    name: 'Bengkel Sinar Mandiri',
    waNumber: '081298765432',
    notes: 'Servis AC mobil & ganti oli cepat. Buka Senin-Sabtu 08.00-17.00, parkir luas.',
    imageDataUrl: '',
    pinned: true,
    createdAt: now - 86400000 * 3,
    updatedAt: now - 86400000 * 2,
  },
  {
    id: 'seed-2',
    url: 'https://m.facebook.com/groups/infokostjakarta',
    folder: 'Facebook',
    name: 'Info Kost Putra Eksklusif Pak Budi',
    waNumber: '085611223344',
    notes: 'AC, Wi-Fi 100Mbps, kamar mandi dalam, Rp 1.650.000/bulan dekat stasiun.',
    imageDataUrl: '',
    pinned: false,
    createdAt: now - 86400000 * 2,
    updatedAt: now - 86400000,
  },
  {
    id: 'seed-3',
    url: 'https://www.tokopedia.com/alatkantor-jaya',
    folder: 'Tokopedia',
    name: 'Supplier Kertas & ATK Jaya',
    waNumber: '081344556677',
    notes: 'Langganan kertas A4 80gsm dan tinta printer. Diskon grosir minimal 5 dus.',
    imageDataUrl: '',
    pinned: false,
    createdAt: now - 3600000 * 14,
    updatedAt: now - 3600000 * 14,
  },
  {
    id: 'seed-4',
    url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    folder: 'YouTube',
    name: 'Referensi Tutorial Renovasi Minimalis',
    waNumber: '',
    notes: 'Video ide pencahayaan ruang kerja & rak dinding modular hemat tempat.',
    imageDataUrl: '',
    pinned: false,
    createdAt: now - 3600000 * 5,
    updatedAt: now - 3600000 * 5,
  },
];

export const INITIAL_SEED_LOGS: ActivityLog[] = INITIAL_SEED_ITEMS.map((item, idx) => ({
  id: `seed-log-${idx + 1}`,
  timestamp: item.createdAt,
  action: 'Ditambahkan',
  itemId: item.id,
  itemName: item.name,
  itemUrl: item.url,
  folder: item.folder,
  snapshot: item,
}));
