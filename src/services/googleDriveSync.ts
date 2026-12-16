import type { DirectoryBackupPayload } from '../types/directory';
import {
  getDriveFileNameForEmail,
  mergeDirectoryDatabases,
  type DirectorySyncState,
} from '../utils/directoryLogic';
import { parseJsonBackupPayload } from '../utils/storage';

export class DriveAuthExpiredError extends Error {
  constructor(message = 'Sesi Google kedaluwarsa.') {
    super(message);
    this.name = 'DriveAuthExpiredError';
  }
}

export interface DriveFileMeta {
  id: string;
  name: string;
  modifiedTime: string;
}

export async function findDriveDatabaseFile(
  accessToken: string,
  email: string,
): Promise<DriveFileMeta | null> {
  const fileName = getDriveFileNameForEmail(email);
  const query = encodeURIComponent(`name='${fileName.replace(/'/g, "\\'")}' and trashed=false`);
  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${query}&fields=files(id,name,modifiedTime)&spaces=drive&pageSize=5`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    },
  );

  if (res.status === 401) {
    throw new DriveAuthExpiredError();
  }
  if (!res.ok) {
    throw new Error(`Gagal mencari file di Google Drive (${res.status}).`);
  }

  const data = (await res.json()) as { files?: DriveFileMeta[] };
  return data.files && data.files.length > 0 ? data.files[0] : null;
}

export async function getDriveFileMetadata(
  accessToken: string,
  fileId: string,
): Promise<DriveFileMeta | null> {
  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?fields=id,name,modifiedTime,trashed`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    },
  );

  if (res.status === 401) {
    throw new DriveAuthExpiredError();
  }
  if (res.status === 404) {
    return null;
  }
  if (!res.ok) {
    throw new Error(`Gagal memeriksa pembaruan Google Drive (${res.status}).`);
  }

  const data = (await res.json()) as DriveFileMeta & { trashed?: boolean };
  if (data.trashed) return null;
  return data;
}

export async function downloadDriveDatabase(
  accessToken: string,
  fileId: string,
): Promise<DirectorySyncState> {
  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    },
  );

  if (res.status === 401) {
    throw new DriveAuthExpiredError();
  }
  if (!res.ok) {
    throw new Error(`Gagal mengunduh database dari Google Drive (${res.status}).`);
  }

  const text = await res.text();
  if (!text.trim()) {
    return { items: [], logs: [], deletedIds: {} };
  }

  const parsed = parseJsonBackupPayload(text);
  return {
    items: parsed.items,
    logs: parsed.logs,
    deletedIds: parsed.deletedIds ?? {},
  };
}

export async function uploadDriveDatabase(
  accessToken: string,
  email: string,
  existingFileId: string | null,
  state: DirectorySyncState,
): Promise<DriveFileMeta> {
  const fileName = getDriveFileNameForEmail(email);
  const payload: DirectoryBackupPayload = {
    app: 'PustakaLink',
    version: 2,
    exportedAt: new Date().toISOString(),
    items: state.items,
    logs: state.logs,
    deletedIds: state.deletedIds,
  };

  const metadata = existingFileId
    ? { name: fileName }
    : { name: fileName, mimeType: 'application/json' };

  const boundary = '-------pustakalink_drive_boundary_' + Date.now();
  const body =
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${JSON.stringify(metadata)}\r\n` +
    `--${boundary}\r\n` +
    `Content-Type: application/json\r\n\r\n` +
    `${JSON.stringify(payload)}\r\n` +
    `--${boundary}--`;

  const endpoint = existingFileId
    ? `https://www.googleapis.com/upload/drive/v3/files/${encodeURIComponent(existingFileId)}?uploadType=multipart&fields=id,name,modifiedTime`
    : `https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,modifiedTime`;

  const res = await fetch(endpoint, {
    method: existingFileId ? 'PATCH' : 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': `multipart/related; boundary=${boundary}`,
    },
    body,
  });

  if (res.status === 401) {
    throw new DriveAuthExpiredError();
  }
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Gagal mengunggah ke Google Drive (${res.status}): ${errText}`);
  }

  return (await res.json()) as DriveFileMeta;
}

export async function fetchMergeAndSaveDrive(
  accessToken: string,
  email: string,
  localState: DirectorySyncState,
  knownFileId: string | null,
): Promise<{
  mergedState: DirectorySyncState;
  fileMeta: DriveFileMeta;
  pulledRemoteChanges: boolean;
}> {
  let targetFile = knownFileId ? await getDriveFileMetadata(accessToken, knownFileId) : null;
  if (!targetFile) {
    targetFile = await findDriveDatabaseFile(accessToken, email);
  }

  let stateToUpload: DirectorySyncState = localState;
  let pulledRemoteChanges = false;

  if (targetFile) {
    const remoteState = await downloadDriveDatabase(accessToken, targetFile.id);
    const merged = mergeDirectoryDatabases(localState, remoteState);
    stateToUpload = {
      items: merged.items,
      logs: merged.logs,
      deletedIds: merged.deletedIds,
    };
    pulledRemoteChanges = merged.changedFromLocal;
  }

  const updatedMeta = await uploadDriveDatabase(
    accessToken,
    email,
    targetFile ? targetFile.id : null,
    stateToUpload,
  );

  return {
    mergedState: stateToUpload,
    fileMeta: updatedMeta,
    pulledRemoteChanges,
  };
}
