import test from 'node:test';
import assert from 'node:assert/strict';
import {
  extractFolderFromUrl,
  normalizeUrl,
  normalizePhoneWA,
  formatWhatsAppUrl,
  findDuplicateItem,
  filterAndSortItems,
  formatCardCopyText,
  validateFormValues,
  mergeDirectoryDatabases,
  buildSheetRowValues,
  getDriveFileNameForEmail,
} from './directoryLogic';
import type { DirectoryItem } from '../types/directory';

const sampleItems: DirectoryItem[] = [
  {
    id: '1',
    url: 'https://m.facebook.com/tokobudi',
    folder: 'Facebook',
    name: 'Toko Budi Jaya',
    waNumber: '08123456789',
    notes: 'Sedia alat listrik lengkap',
    imageDataUrl: '',
    pinned: false,
    createdAt: 1000,
    updatedAt: 2000,
  },
  {
    id: '2',
    url: 'https://maps.google.com/?q=Bengkel+Sinar',
    folder: 'Google Maps',
    name: 'Bengkel Sinar',
    waNumber: '62899887766',
    notes: 'Buka sampai jam 21.00',
    imageDataUrl: '',
    pinned: true,
    createdAt: 1500,
    updatedAt: 1500,
  },
];

test('extractFolderFromUrl detects known platforms and strips mobile/web prefixes', () => {
  assert.equal(extractFolderFromUrl('https://m.facebook.com/pages/123'), 'Facebook');
  assert.equal(extractFolderFromUrl('https://www.youtube.com/watch?v=abc'), 'YouTube');
  assert.equal(extractFolderFromUrl('https://maps.google.com/?q=Jakarta'), 'Google Maps');
  assert.equal(extractFolderFromUrl('https://google.com/maps/place/Monas'), 'Google Maps');
  assert.equal(extractFolderFromUrl('https://web.whatsapp.com/send?phone=6281'), 'WhatsApp');
  assert.equal(extractFolderFromUrl('https://www.mamikos.com/kost-putra'), 'Mamikos');
  assert.equal(extractFolderFromUrl('https://toko-kopi.co.id/menu'), 'Toko-kopi');
});

test('normalizePhoneWA converts 08... to 628... and strips punctuation', () => {
  assert.equal(normalizePhoneWA('0812-3456-7890'), '6281234567890');
  assert.equal(normalizePhoneWA('+62 812 345 678'), '62812345678');
  assert.equal(normalizePhoneWA('81234567'), '6281234567');
  assert.equal(formatWhatsAppUrl('08123456789'), 'https://wa.me/628123456789');
});

test('normalizeUrl strips protocol, www/m prefixes, and trailing slash', () => {
  assert.equal(
    normalizeUrl('https://m.facebook.com/tokobudi/'),
    normalizeUrl('http://www.facebook.com/tokobudi'),
  );
});

test('findDuplicateItem detects URL, WA, and both duplicates while respecting excludeId', () => {
  const dupUrl = findDuplicateItem(sampleItems, 'https://www.facebook.com/tokobudi/', '');
  assert.equal(dupUrl?.reason, 'url');
  assert.equal(dupUrl?.item.id, '1');

  const dupWa = findDuplicateItem(sampleItems, 'https://example.com', '628123456789');
  assert.equal(dupWa?.reason, 'wa');
  assert.equal(dupWa?.item.id, '1');

  const dupBoth = findDuplicateItem(sampleItems, 'https://facebook.com/tokobudi', '0812-3456-789');
  assert.equal(dupBoth?.reason, 'both');

  const excluded = findDuplicateItem(sampleItems, 'https://facebook.com/tokobudi', '08123456789', '1');
  assert.equal(excluded, null);
});

test('filterAndSortItems prioritizes pinned cards and matches query across fields', () => {
  const all = filterAndSortItems(sampleItems, '', null);
  assert.equal(all[0].id, '2'); // pinned item comes first even with older updatedAt

  const byNote = filterAndSortItems(sampleItems, 'listrik', null);
  assert.equal(byNote.length, 1);
  assert.equal(byNote[0].id, '1');

  const byWa = filterAndSortItems(sampleItems, '628123', null);
  assert.equal(byWa.length, 1);
  assert.equal(byWa[0].id, '1');
});

test('formatCardCopyText formats full card metadata cleanly', () => {
  const text = formatCardCopyText(sampleItems[0]);
  assert.match(text, /Nama: Toko Budi Jaya/);
  assert.match(text, /WhatsApp: 628123456789/);
  assert.match(text, /Link: https:\/\/m\.facebook\.com\/tokobudi/);
});

test('validateFormValues requires valid URL and non-empty name', () => {
  assert.equal(validateFormValues({ url: '', folder: '', name: '', waNumber: '', notes: '', imageDataUrl: '' }).valid, false);
  assert.equal(validateFormValues({ url: 'invalid', folder: '', name: 'Test', waNumber: '', notes: '', imageDataUrl: '' }).valid, false);
  assert.equal(validateFormValues({ url: 'https://example.com', folder: 'Example', name: 'Test', waNumber: '', notes: '', imageDataUrl: '' }).valid, true);
});

test('mergeDirectoryDatabases picks newest updatedAt and honors deletedIds tombstones', () => {
  const localItemOlder: DirectoryItem = {
    ...sampleItems[0],
    name: 'Toko Budi Lama',
    updatedAt: 2000,
  };
  const remoteItemNewer: DirectoryItem = {
    ...sampleItems[0],
    name: 'Toko Budi Baru dari HP',
    updatedAt: 5000,
  };
  const remoteOnlyItem: DirectoryItem = {
    ...sampleItems[1],
    id: 'remote-3',
    name: 'Item Baru Perangkat Lain',
    updatedAt: 4000,
  };
  const deletedInRemote: DirectoryItem = {
    ...sampleItems[1],
    id: '2',
    updatedAt: 1500,
  };

  const merged = mergeDirectoryDatabases(
    {
      items: [localItemOlder, deletedInRemote],
      logs: [],
      deletedIds: {},
    },
    {
      items: [remoteItemNewer, remoteOnlyItem],
      logs: [],
      deletedIds: { '2': 3000 },
    },
  );

  assert.equal(merged.changedFromLocal, true);
  assert.equal(merged.items.length, 2);
  assert.equal(merged.items.find((i) => i.id === '1')?.name, 'Toko Budi Baru dari HP');
  assert.equal(merged.items.find((i) => i.id === '2'), undefined);
  assert.equal(merged.deletedIds['2'], 3000);
});

test('mergeDirectoryDatabases keeps restored item if updatedAt is newer than deletedAt', () => {
  const restoredItem: DirectoryItem = {
    ...sampleItems[0],
    updatedAt: 6000,
  };

  const merged = mergeDirectoryDatabases(
    {
      items: [restoredItem],
      logs: [],
      deletedIds: {},
    },
    {
      items: [],
      logs: [],
      deletedIds: { '1': 4000 },
    },
  );

  assert.equal(merged.items.length, 1);
  assert.equal(merged.items[0].id, '1');
  assert.equal(merged.deletedIds['1'], undefined);
});

test('buildSheetRowValues formats 8 columns without Base64 image data', () => {
  const row = buildSheetRowValues('Tambah', {
    ...sampleItems[0],
    imageDataUrl: 'data:image/jpeg;base64,/9j/4AAQSkZJRg==',
    pinned: true,
  });
  assert.equal(row.length, 8);
  assert.equal(row[1], 'Tambah');
  assert.equal(row[2], 'Facebook');
  assert.equal(row[3], 'Toko Budi Jaya');
  assert.equal(row[4], '628123456789');
  assert.equal(row[5], 'https://m.facebook.com/tokobudi');
  assert.equal(row[7], 'Disematkan');
  assert.equal(row.some((cell) => cell.includes('data:image')), false);
});

test('getDriveFileNameForEmail produces clean per-account filename', () => {
  assert.equal(
    getDriveFileNameForEmail('Budi.Santoso@gmail.com'),
    'PustakaLink_DB_budi.santoso@gmail.com.json',
  );
});

