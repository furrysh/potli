import {PackedRemote, type FileName, type Remote} from '../sync/remote';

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

  async permissions(fileId: string): Promise<Permission[]> {
    const res = await this.call(`${API}/files/${encodeURIComponent(fileId)}/permissions?fields=permissions(id,type,role,emailAddress,displayName)`);
    return ((await res.json()) as {permissions?: Permission[]}).permissions ?? [];
  }

  async rename(fileId: string, name: string): Promise<void> {
    await this.call(`${API}/files/${encodeURIComponent(fileId)}?fields=id`, {method: 'PATCH', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({name})});
  }

  async parents(fileId: string): Promise<string[]> {
    try {
      const res = await this.call(`${API}/files/${encodeURIComponent(fileId)}?fields=parents`);
      return ((await res.json()) as {parents?: string[]}).parents ?? [];
    } catch {
      return [];
    }
  }

  async removePermission(fileId: string, permissionId: string): Promise<void> {
    await this.call(`${API}/files/${encodeURIComponent(fileId)}/permissions/${encodeURIComponent(permissionId)}`, {method: 'DELETE'});
  }
}

/** One Google account (or link) that can open the family copy. */
export interface DriveAccess {
  key: string;
  kind: 'user' | 'anyone' | 'other';
  email: string;
  name: string;
  role: string;
  /** Where this access is granted: the folder and/or single files. */
  grants: {fileId: string; permissionId: string}[];
}

interface Permission {
  id: string;
  type: string;
  role: string;
  emailAddress?: string;
  displayName?: string;
}

/** Everyone who can open the family folder or any of its files, owner first. */
export async function listAccess(drive: Drive, ids: DriveFiles): Promise<DriveAccess[]> {
  const byKey = new Map<string, DriveAccess>();
  const folder = await folderOf(drive, ids);
  for (const fileId of [...new Set([folder, ...knownIds(ids)])].filter(Boolean)) {
    let list: Permission[];
    try {
      list = await drive.permissions(fileId);
    } catch (e) {
      // A joined phone may not reach the folder itself; its files still show inherited access.
      if (fileId === folder && e instanceof DriveError && (e.status === 403 || e.status === 404)) continue;
      throw e;
    }
    for (const p of list) {
      const kind = p.type === 'user' ? 'user' : p.type === 'anyone' ? 'anyone' : 'other';
      const email = (p.emailAddress ?? '').toLowerCase();
      const key = kind === 'user' && email ? email : `${p.type}:${p.id}`;
      const a = byKey.get(key) ?? {key, kind, email, name: p.displayName ?? '', role: p.role, grants: []};
      if (p.role === 'owner') a.role = 'owner';
      a.grants.push({fileId, permissionId: p.id});
      byKey.set(key, a);
    }
  }
  return [...byKey.values()].sort((x, y) => Number(y.role === 'owner') - Number(x.role === 'owner') || x.email.localeCompare(y.email));
}

/** A joining phone knows only the family files; the folder is their parent in Drive. */
async function folderOf(drive: Drive, ids: DriveFiles): Promise<string> {
  if (ids.folder) return ids.folder;
  const first = knownIds(ids)[0];
  return first ? ((await drive.parents(first))[0] ?? '') : '';
}

/** Takes the access away everywhere it was granted: the folder first, then any single file. */
export async function removeAccess(drive: Drive, ids: DriveFiles, a: DriveAccess): Promise<void> {
  if (a.role === 'owner') throw new Error('The owner cannot be removed');
  const folder = await folderOf(drive, ids);
  const grants = [...a.grants].sort((x, y) => Number(y.fileId === folder) - Number(x.fileId === folder));
  for (const g of grants) {
    try {
      await drive.removePermission(g.fileId, g.permissionId);
    } catch (e) {
      // Access a file had only through the folder is already gone once the folder's is removed.
      if (!(e instanceof DriveError && e.status === 404) || g.fileId === folder) throw e;
    }
  }
}

/** The ids of the family's files in Drive. Not secret; kept on each phone. */
export interface DriveFiles {
  folder: string;
  /** The one family file (all parts of the family copy). */
  main?: string;
  /** Older families (v0.2.5 and before): three separate files, until moved into `main`. */
  files?: Partial<Record<FileName, string>>;
  /** The document files this phone can reach (made here, or picked once). */
  docs?: string[];
  /** Another phone moved the family copy into this one file; this phone must pick it once. */
  next?: string;
  /** ...and the family's documents into this one file. */
  nextDocs?: string;
}

/** Every family file id this phone knows, for the sharing list. */
export function knownIds(ids: DriveFiles): string[] {
  return [...new Set([ids.main ?? '', ...Object.values(ids.files ?? {}), ...(ids.docs ?? [])].filter((x): x is string => !!x))];
}

/** Older families' three files, read and written by name. */
export class DriveRemote implements Remote {
  private drive: Drive;
  private ids: Partial<Record<FileName, string>>;
  constructor(drive: Drive, ids: Partial<Record<FileName, string>>) {
    this.drive = drive;
    this.ids = ids;
  }
  async read(name: FileName) {
    const id = this.ids[name];
    if (!id) return null;
    const t = await this.drive.read(id);
    return t === '' ? null : t;
  }
  async write(name: FileName, text: string) {
    const id = this.ids[name];
    if (!id) throw new Error(`No Drive file for ${name}`);
    await this.drive.update(id, text);
  }
}

/** The family copy in Drive: the one file, or an older family's three. */
export function familyRemote(drive: Drive, ids: DriveFiles): Remote | null {
  if (ids.main) {
    const id = ids.main;
    return new PackedRemote({read: () => drive.read(id), write: t => drive.update(id, t)});
  }
  return ids.files ? new DriveRemote(drive, ids.files) : null;
}

/** First phone of the family: makes the folder and the fixed, empty files. */
/** The Drive folder's name: after the family, so several families never look alike in Drive. */
export function folderName(family?: string): string {
  const n = (family ?? '').replace(/[\u0000-\u001f\u007f/\\]/g, '').trim().slice(0, 40);
  return n ? `Potli – ${n} (locked)` : 'Potli family copy (locked)';
}

export async function createFamilyFiles(drive: Drive, family?: string): Promise<DriveFiles> {
  const folder = await drive.createFolder(folderName(family));
  const main = await drive.createFile('potli-family', folder, '');
  return {folder, main};
}
