import type {FileName, Remote} from '../sync/remote';

const API = 'https://www.googleapis.com/drive/v3';
const UPLOAD = 'https://www.googleapis.com/upload/drive/v3';

export class DriveError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

/**
 * The few Google Drive calls Potli makes, with the drive.file permission:
 * only files Potli created, or that the member picked once, are reachable.
 */
export class Drive {
  private token: string;
  private fetcher: typeof fetch;
  constructor(token: string, fetcher: typeof fetch = (...a) => fetch(...a)) {
    this.token = token;
    this.fetcher = fetcher;
  }

  private async call(url: string, init: RequestInit = {}): Promise<Response> {
    const res = await this.fetcher(url, {...init, headers: {Authorization: `Bearer ${this.token}`, ...(init.headers ?? {})}, referrerPolicy: 'no-referrer', cache: 'no-store'});
    if (!res.ok) throw new DriveError(res.status, `Google Drive answered ${res.status}`);
    return res;
  }

  async createFolder(name: string): Promise<string> {
    const res = await this.call(`${API}/files?fields=id`, {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({name, mimeType: 'application/vnd.google-apps.folder'}),
    });
    return ((await res.json()) as {id: string}).id;
  }

  async createFile(name: string, parentId: string, text: string): Promise<string> {
    const boundary = `potli${crypto.getRandomValues(new Uint32Array(2)).join('')}`;
    const body =
      `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify({name, parents: [parentId], mimeType: 'application/octet-stream'})}\r\n` +
      `--${boundary}\r\nContent-Type: application/octet-stream\r\n\r\n${text}\r\n--${boundary}--`;
    const res = await this.call(`${UPLOAD}/files?uploadType=multipart&fields=id`, {method: 'POST', headers: {'Content-Type': `multipart/related; boundary=${boundary}`}, body});
    return ((await res.json()) as {id: string}).id;
  }

  async read(fileId: string): Promise<string | null> {
    try {
      const res = await this.call(`${API}/files/${encodeURIComponent(fileId)}?alt=media`);
      return await res.text();
    } catch (e) {
      if (e instanceof DriveError && e.status === 404) return null;
      throw e;
    }
  }

  async update(fileId: string, text: string): Promise<void> {
    await this.call(`${UPLOAD}/files/${encodeURIComponent(fileId)}?uploadType=media&fields=id`, {method: 'PATCH', headers: {'Content-Type': 'application/octet-stream'}, body: text});
  }

  /** Lets a family member's Google account read and write the family folder. */
  async shareWith(folderId: string, email: string): Promise<void> {
    await this.call(`${API}/files/${encodeURIComponent(folderId)}/permissions?sendNotificationEmail=true`, {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({role: 'writer', type: 'user', emailAddress: email.trim()}),
    });
  }
}

/** The ids of the family's fixed files in Drive. Not secret; kept on each phone. */
export interface DriveFiles {
  folder: string;
  files: Record<FileName, string>;
}

export class DriveRemote implements Remote {
  private drive: Drive;
  private ids: DriveFiles;
  constructor(drive: Drive, ids: DriveFiles) {
    this.drive = drive;
    this.ids = ids;
  }
  async read(name: FileName) {
    const id = this.ids.files[name];
    if (!id) return null;
    const t = await this.drive.read(id);
    return t === '' ? null : t;
  }
  async write(name: FileName, text: string) {
    const id = this.ids.files[name];
    if (!id) throw new Error(`No Drive file for ${name}`);
    await this.drive.update(id, text);
  }
}

/** First phone of the family: makes the folder and the fixed, empty files. */
export async function createFamilyFiles(drive: Drive, names: FileName[]): Promise<DriveFiles> {
  const folder = await drive.createFolder('Potli family copy (locked)');
  const files = {} as Record<FileName, string>;
  for (const n of names) files[n] = await drive.createFile(`potli-${n}`, folder, '');
  return {folder, files};
}
