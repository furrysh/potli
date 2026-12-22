import {PackedRemote, type FileName, type Remote} from '../sync/remote';

const API = 'https://www.googleapis.com/drive/v3';
const UPLOAD = 'https://www.googleapis.com/upload/drive/v3';
/** The Drive property that marks what the recovery link copy holds. */
const LINK_MARK = 'potliMark';
/** Bigger writes use a resumable upload (Google's simple upload stops at 5 MB). */
export const SIMPLE_UPLOAD_MAX = 4_500_000;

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

  /** The signed-in Google account's address (a hint so Google need not ask which account next time). */
  async whoAmI(): Promise<string> {
    const res = await this.call(`${API}/about?fields=user(emailAddress)`);
    return ((await res.json()) as {user?: {emailAddress?: string}}).user?.emailAddress ?? '';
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
      `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify({name, ...(parentId ? {parents: [parentId]} : {}), mimeType: 'application/octet-stream'})}\r\n` +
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

  /**
   * Writes the file; returns Drive's new version number for it (when Drive says).
   * Google takes at most 5 MB in one simple upload, and the family file grows with
   * its documents, so a bigger file goes up as a resumable upload (two requests).
   */
  async update(fileId: string, text: string): Promise<string> {
    const id = encodeURIComponent(fileId);
    let res: Response;
    if (new Blob([text]).size <= SIMPLE_UPLOAD_MAX) {
      res = await this.call(`${UPLOAD}/files/${id}?uploadType=media&fields=id,version`, {method: 'PATCH', headers: {'Content-Type': 'application/octet-stream'}, body: text});
    } else {
      const start = await this.call(`${UPLOAD}/files/${id}?uploadType=resumable&fields=id,version`, {method: 'PATCH', headers: {'Content-Type': 'application/json; charset=UTF-8', 'X-Upload-Content-Type': 'application/octet-stream'}, body: '{}'});
      const session = start.headers.get('Location');
      if (!session || !session.startsWith(`${UPLOAD}/files/`)) throw new DriveError(0, 'Google Drive gave no upload address');
      res = await this.call(session, {method: 'PUT', headers: {'Content-Type': 'application/octet-stream'}, body: text});
    }
    try {
      return String(((await res.json()) as {version?: string | number}).version ?? '');
    } catch {
      return '';
    }
  }

  /**
   * Drive keeps old versions of a file (up to 100, for 30 days) and they count
   * against the owner's storage. The family file is rewritten often and carries
   * the documents, so Potli deletes all but the newest `keep` versions.
   */
  async pruneVersions(fileId: string, keep = 2): Promise<number> {
    const res = await this.call(`${API}/files/${encodeURIComponent(fileId)}/revisions?fields=revisions(id)&pageSize=200`);
    const all = ((await res.json()) as {revisions?: {id: string}[]}).revisions ?? [];
    const old = all.slice(0, Math.max(0, all.length - keep));
    for (const r of old) await this.call(`${API}/files/${encodeURIComponent(fileId)}/revisions/${encodeURIComponent(r.id)}`, {method: 'DELETE'}).catch(() => undefined);
    return old.length;
  }

  /** Drive's version number for a file: goes up on every change (a tiny call, no download). */
  async version(fileId: string): Promise<string> {
    const res = await this.call(`${API}/files/${encodeURIComponent(fileId)}?fields=version`);
    return String(((await res.json()) as {version?: string | number}).version ?? '');
  }

  /**
   * Lets a family member's Google account read and write the family folder. With `notify`
   * off, Google sends them no email, and refuses (400) an address that has no Google account.
   */
  async shareWith(folderId: string, email: string, notify = true): Promise<void> {
    await this.call(`${API}/files/${encodeURIComponent(folderId)}/permissions?sendNotificationEmail=${notify}`, {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({role: 'writer', type: 'user', emailAddress: email.trim()}),
    });
  }

  /**
   * Lets anyone with the file's id download it, without a Google account: used only
   * for the recovery sheet's link copy, which is locked so that only the sheet's code
   * opens it. Not findable in search. Google Workspace accounts may refuse (403).
   */
  async shareWithAnyone(fileId: string): Promise<void> {
    await this.call(`${API}/files/${encodeURIComponent(fileId)}/permissions?fields=id`, {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({role: 'reader', type: 'anyone', allowFileDiscovery: false}),
    });
  }

  /** Is the file still there and not in the bin? */
  async isLive(fileId: string): Promise<boolean> {
    try {
      const res = await this.call(`${API}/files/${encodeURIComponent(fileId)}?fields=trashed`);
      return !((await res.json()) as {trashed?: boolean}).trashed;
    } catch (e) {
      if (e instanceof DriveError && (e.status === 404 || e.status === 403)) return false;
      throw e;
    }
  }

  /**
   * Downloads a file anyone with its id may read, with no Google sign-in: the
   * recovery sheet's link copy, on the phone of the person who takes over. Google
   * wants the app's API key, which works only from Potli's own website (it checks
   * the address the request comes from, so that much is sent). Null if it is gone.
   */
  static async readPublic(fileId: string, apiKey: string, fetcher: typeof fetch = (...a) => fetch(...a)): Promise<string | null> {
    const res = await fetcher(`${API}/files/${encodeURIComponent(fileId)}?alt=media&key=${encodeURIComponent(apiKey)}`, {referrerPolicy: 'strict-origin', cache: 'no-store', credentials: 'omit'});
    if (res.status === 404) return null;
    if (!res.ok) throw new DriveError(res.status, `Google Drive answered ${res.status}`);
    return await res.text();
  }

  /**
   * Writes a short mark of what the recovery link copy holds on the file itself
   * (a Drive property, readable by anyone who can read the file), so a phone can
   * tell whether the copy is up to date without downloading it.
   */
  async setLinkMark(fileId: string, mark: string): Promise<void> {
    await this.call(`${API}/files/${encodeURIComponent(fileId)}?fields=id`, {method: 'PATCH', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({properties: {[LINK_MARK]: mark}})});
  }

  /**
   * The link copy's mark, read the way the person who takes over would reach it:
   * no sign-in, only the app's key. '' when it has no mark yet, null when Google
   * says it is gone or in the bin.
   */
  static async publicLinkMark(fileId: string, apiKey: string, fetcher: typeof fetch = (...a) => fetch(...a)): Promise<string | null> {
    const res = await fetcher(`${API}/files/${encodeURIComponent(fileId)}?fields=trashed,properties&key=${encodeURIComponent(apiKey)}`, {referrerPolicy: 'strict-origin', cache: 'no-store', credentials: 'omit'});
    if (res.status === 404) return null;
    if (!res.ok) throw new DriveError(res.status, `Google Drive answered ${res.status}`);
    const j = (await res.json()) as {trashed?: boolean; properties?: Record<string, string>};
    if (j.trashed) return null;
    return j.properties?.[LINK_MARK] ?? '';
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

  /**
   * Potli files and folders this Google account owns. With drive.file, Google
   * lists only what Potli itself made (or what was picked), never other files.
   */
  async ownPotliFiles(): Promise<DriveItem[]> {
    const out: DriveItem[] = [];
    let page = '';
    for (let i = 0; i < 10; i++) {
      const q = encodeURIComponent("'me' in owners and trashed = false");
      const res = await this.call(`${API}/files?q=${q}&pageSize=200&fields=nextPageToken,files(id,name,mimeType,parents,createdTime,modifiedTime)${page ? `&pageToken=${encodeURIComponent(page)}` : ''}`);
      const j = (await res.json()) as {files?: DriveItem[]; nextPageToken?: string};
      out.push(...(j.files ?? []));
      if (!j.nextPageToken) break;
      page = j.nextPageToken;
    }
    return out;
  }

  /** Moves a file or folder (with what is inside) to the Drive bin, where Google empties it after 30 days. */
  async trash(fileId: string): Promise<void> {
    await this.call(`${API}/files/${encodeURIComponent(fileId)}?fields=id`, {method: 'PATCH', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({trashed: true})});
  }

  async removePermission(fileId: string, permissionId: string): Promise<void> {
    await this.call(`${API}/files/${encodeURIComponent(fileId)}/permissions/${encodeURIComponent(permissionId)}`, {method: 'DELETE'});
  }
}

export interface DriveItem {
  id: string;
  name: string;
  mimeType: string;
  parents?: string[];
  createdTime?: string;
  modifiedTime?: string;
}

const FOLDER = 'application/vnd.google-apps.folder';

/**
 * What can go from Drive: in the family's own folder, every file but the one
 * family file (old three-file copies, old document files, notes left by the
 * move), once `oldOk` says every phone has moved on; and every other Potli
 * folder or file this account made while trying Potli out.
 */
export function leftovers(all: DriveItem[], ids: DriveFiles, oldOk: boolean, alsoKeep: string[] = []): {inFolder: DriveItem[]; elsewhere: DriveItem[]} {
  const keep = new Set([ids.folder, ids.main ?? '', ...alsoKeep].filter(Boolean));
  if (!ids.main || !ids.folder) return {inFolder: [], elsewhere: []};
  const inFolder = oldOk ? all.filter(f => !keep.has(f.id) && f.parents?.includes(ids.folder)) : [];
  const foldersGoing = new Set(all.filter(f => f.mimeType === FOLDER && !keep.has(f.id)).map(f => f.id));
  // Inside a folder that goes, files go with it: list only the folder. Inside a folder that stays
  // (another family's on this phone, the second backup's), nothing goes.
  const elsewhere = all.filter(f => !keep.has(f.id) && !f.parents?.includes(ids.folder) && !f.parents?.some(p => foldersGoing.has(p) || keep.has(p)));
  return {inFolder, elsewhere};
}

/** Days without a change before a Potli folder outside the family's goes to the bin by itself. */
export const OLD_AFTER_DAYS = 7;

/**
 * Of the Potli items outside the family folder, those nothing has changed in for
 * `days`: a folder counts as changed when any file in it changed. A family in use
 * writes to its file at least every hour, so another family kept in the same
 * Google account is never taken.
 */
export function quietSince(elsewhere: DriveItem[], all: DriveItem[], now: number, days = OLD_AFTER_DAYS): DriveItem[] {
  const last = (x: DriveItem) => Date.parse(x.modifiedTime ?? x.createdTime ?? '') || now;
  const cutoff = now - days * 86_400_000;
  return elsewhere.filter(x => {
    const inside = x.mimeType === FOLDER ? all.filter(f => f.parents?.includes(x.id)) : [];
    return [x, ...inside].every(f => last(f) < cutoff);
  });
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

/**
 * Lets the Gmail address a new phone will use open the family copy (Add a phone, Kshitij,
 * 21 Dec). Nothing to do if it can already. Google sends no email: the phone joins with the
 * code, not a link. A phone that joined may not reach the folder; it shares the family file.
 */
export async function shareFamily(drive: Drive, ids: DriveFiles, email: string): Promise<'ok' | 'not-google'> {
  const to = email.trim().toLowerCase();
  if ((await listAccess(drive, ids)).some(a => a.kind === 'user' && a.email === to)) return 'ok';
  const folder = await folderOf(drive, ids);
  for (const target of [folder, ids.main ?? ''].filter(Boolean)) {
    try {
      await drive.shareWith(target, to, false);
      return 'ok';
    } catch (e) {
      // 400: Google knows no account with this address (a typo, or not a Google account).
      if (e instanceof DriveError && e.status === 400) return 'not-google';
      if (!(e instanceof DriveError && (e.status === 403 || e.status === 404)) || target === ids.main) throw e;
    }
  }
  throw new DriveError(0, 'Nothing to share');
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

/**
 * The last copy of each family file this phone read or wrote, with Drive's
 * version number. The family file also holds the documents, so Potli downloads
 * it again only when the version says something changed.
 */
const copies = new Map<string, {version: string; text: string | null}>();

/** The one family file, read only when it changed. */
export function oneFile(drive: Drive, id: string): PackedRemote {
  return new PackedRemote({
    read: async () => {
      const version = await drive.version(id).catch(() => '');
      const kept = copies.get(id);
      if (version && kept?.version === version) return kept.text;
      const text = await drive.read(id);
      // The family file is made with empty text, so missing means gone (deleted, or its Google account closed).
      if (text === null) throw new DriveError(404, 'The family file is gone');
      if (version) copies.set(id, {version, text});
      return text;
    },
    write: async text => {
      const version = await drive.update(id, text);
      if (version) copies.set(id, {version, text});
      else copies.delete(id);
    },
  });
}

/** The family copy in Drive: the one file, or an older family's three. */
export function familyRemote(drive: Drive, ids: DriveFiles): Remote | null {
  if (ids.main) return oneFile(drive, ids.main);
  return ids.files ? new DriveRemote(drive, ids.files) : null;
}

/** Can this phone open this documents file? The family file always; others once picked. */
export function canOpenDocs(ids: DriveFiles | null, shelf: string): boolean {
  return !!ids && (shelf === ids.main || !!ids.docs?.includes(shelf));
}

/** Documents by file id: kept inside the family file, or (older families) in files of their own. */
export function docStore(drive: Drive, ids: DriveFiles) {
  const main = ids.main ? oneFile(drive, ids.main) : null;
  return {
    read: (fileId: string) => (main && fileId === ids.main ? main.read('docs') : drive.read(fileId)),
    update: async (fileId: string, text: string) => {
      if (main && fileId === ids.main) await main.write('docs', text);
      else await drive.update(fileId, text);
    },
  };
}

/** First phone of the family: makes the folder and the fixed, empty files. */
/** The Drive folder's name: after the family, so several families never look alike in Drive. */
export function folderName(family?: string): string {
  const n = (family ?? '').replace(/[\u0000-\u001f\u007f/\\]/g, '').trim().slice(0, 40);
  return n ? `Potli – ${n} (locked)` : 'Potli family copy (locked)';
}

/** The second backup's folder, in another member's Drive. */
export function backupFolderName(family?: string): string {
  return folderName(family).replace(/ \(locked\)$/, ' (second backup, locked)');
}

export async function createFamilyFiles(drive: Drive, family?: string): Promise<DriveFiles> {
  const folder = await drive.createFolder(folderName(family));
  const main = await drive.createFile('potli-family', folder, '');
  return {folder, main};
}
