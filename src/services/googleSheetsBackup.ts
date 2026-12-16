import type { CloudSettings, DirectoryItem } from '../types/directory';
import { buildSheetRowValues, normalizePhoneWA } from '../utils/directoryLogic';
import { DriveAuthExpiredError } from './googleDriveSync';

export const APPS_SCRIPT_TEMPLATE = `function doPost(e) {
  try {
    var data = JSON.parse(e.postData.contents);
    var sheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
    if (sheet.getLastRow() === 0) {
      sheet.appendRow(["Timestamp", "Aksi", "Folder", "Nama", "Nomor WA", "URL", "Catatan", "Status Pin"]);
    }
    sheet.appendRow([
      data.timestamp || new Date().toISOString(),
      data.aksi || "",
      data.folder || "",
      data.nama || "",
      data.wa || "",
      data.url || "",
      data.catatan || "",
      data.statusPin || ""
    ]);
    return ContentService.createTextOutput(JSON.stringify({ status: "ok" }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({ status: "error", message: String(err) }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}`;

const SHEET_HEADERS = [
  'Timestamp',
  'Aksi',
  'Folder',
  'Nama',
  'Nomor WA',
  'URL',
  'Catatan',
  'Status Pin',
];

async function findExistingSpreadsheetInDrive(
  accessToken: string,
  title: string,
): Promise<string | null> {
  const q = encodeURIComponent(
    `name='${title.replace(/'/g, "\\'")}' and mimeType='application/vnd.google-apps.spreadsheet' and trashed=false`,
  );
  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name)&pageSize=2`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    },
  );
  if (res.status === 401) throw new DriveAuthExpiredError();
  if (!res.ok) return null;
  const data = (await res.json()) as { files?: Array<{ id: string }> };
  return data.files && data.files.length > 0 ? data.files[0].id : null;
}

async function getFirstSheetTitle(accessToken: string, spreadsheetId: string): Promise<string | null> {
  const res = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}?fields=sheets(properties(title))`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    },
  );
  if (res.status === 401) throw new DriveAuthExpiredError();
  if (res.status === 404) return null;
  if (!res.ok) {
    throw new Error(`Gagal membaca metadata Google Sheets (${res.status}).`);
  }
  const data = (await res.json()) as {
    sheets?: Array<{ properties?: { title?: string } }>;
  };
  return data.sheets?.[0]?.properties?.title || 'Data';
}

async function createBackupSpreadsheet(
  accessToken: string,
  title: string,
): Promise<{ spreadsheetId: string; sheetTitle: string }> {
  const sheetTitle = 'Cadangan_Direktori';
  const createRes = await fetch('https://sheets.googleapis.com/v4/spreadsheets', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      properties: { title },
      sheets: [{ properties: { title: sheetTitle } }],
    }),
  });

  if (createRes.status === 401) throw new DriveAuthExpiredError();
  if (!createRes.ok) {
    throw new Error(`Gagal membuat spreadsheet baru (${createRes.status}).`);
  }

  const created = (await createRes.json()) as { spreadsheetId: string };
  const range = encodeURIComponent(`${sheetTitle}!A1:H1`);
  await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(created.spreadsheetId)}/values/${range}?valueInputOption=USER_ENTERED`,
    {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ values: [SHEET_HEADERS] }),
    },
  );

  return { spreadsheetId: created.spreadsheetId, sheetTitle };
}

export async function appendRowViaSheetsApi(
  accessToken: string,
  email: string,
  knownSpreadsheetId: string | undefined,
  action: 'Tambah' | 'Edit' | 'Timpa',
  item: DirectoryItem,
): Promise<string> {
  const defaultTitle = `PustakaLink_Cadangan_${email}`;
  let spreadsheetId = knownSpreadsheetId?.trim() || '';
  let sheetTitle: string | null = null;

  if (spreadsheetId) {
    sheetTitle = await getFirstSheetTitle(accessToken, spreadsheetId);
    if (!sheetTitle) {
      spreadsheetId = '';
    }
  }

  if (!spreadsheetId) {
    const found = await findExistingSpreadsheetInDrive(accessToken, defaultTitle);
    if (found) {
      spreadsheetId = found;
      sheetTitle = await getFirstSheetTitle(accessToken, spreadsheetId);
    }
  }

  if (!spreadsheetId || !sheetTitle) {
    const created = await createBackupSpreadsheet(accessToken, defaultTitle);
    spreadsheetId = created.spreadsheetId;
    sheetTitle = created.sheetTitle;
  }

  const rowValues = buildSheetRowValues(action, item);
  const range = encodeURIComponent(`${sheetTitle}!A:H`);
  const appendRes = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${range}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ values: [rowValues] }),
    },
  );

  if (appendRes.status === 401) throw new DriveAuthExpiredError();
  if (!appendRes.ok) {
    throw new Error(`Gagal menulis baris ke Google Sheets (${appendRes.status}).`);
  }

  return spreadsheetId;
}

export async function appendRowViaAppsScript(
  webhookUrl: string,
  action: 'Tambah' | 'Edit' | 'Timpa',
  item: DirectoryItem,
): Promise<void> {
  const payload = {
    timestamp: new Date(item.updatedAt || Date.now()).toISOString(),
    aksi: action,
    folder: item.folder || 'Umum',
    nama: item.name,
    wa: item.waNumber ? normalizePhoneWA(item.waNumber) : '',
    url: item.url,
    catatan: item.notes || '',
    statusPin: item.pinned ? 'Disematkan' : 'Normal',
  };

  await fetch(webhookUrl.trim(), {
    method: 'POST',
    mode: 'no-cors',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(payload),
  });
}

export async function backupRowWriteOnlyToSheets(params: {
  accessToken: string | null;
  email: string | null;
  settings: CloudSettings;
  action: 'Tambah' | 'Edit' | 'Timpa';
  item: DirectoryItem;
}): Promise<{ newSpreadsheetId?: string }> {
  const { accessToken, email, settings, action, item } = params;
  const tasks: Promise<unknown>[] = [];
  let newSpreadsheetId: string | undefined;

  const useApi =
    (settings.sheetsMethod === 'api' || settings.sheetsMethod === 'both') &&
    Boolean(accessToken) &&
    Boolean(email);

  const useWebhook =
    (settings.sheetsMethod === 'apps_script' || settings.sheetsMethod === 'both') &&
    Boolean(settings.appsScriptUrl.trim());

  if (useApi && accessToken && email) {
    tasks.push(
      appendRowViaSheetsApi(
        accessToken,
        email,
        settings.spreadsheetIdByEmail[email],
        action,
        item,
      ).then((id) => {
        newSpreadsheetId = id;
      }),
    );
  }

  if (useWebhook) {
    tasks.push(appendRowViaAppsScript(settings.appsScriptUrl, action, item));
  }

  if (tasks.length > 0) {
    await Promise.allSettled(tasks);
  }

  return { newSpreadsheetId };
}
