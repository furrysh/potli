import {describe, expect, it} from 'vitest';
import {createFamilyFiles, Drive, familyRemote, leftovers, listAccess, quietSince, removeAccess, shareFamily, type DriveItem} from './drive';

function fakeFetch() {
  const calls: Array<{url: string; method: string; auth: string; body: string}> = [];
  const store = new Map<string, string>();
  let n = 0;
  const f = (async (url: string, init: RequestInit) => {
    const method = init.method ?? 'GET';
    calls.push({url, method, auth: (init.headers as Record<string, string>).Authorization, body: String(init.body ?? '')});
    if (method === 'POST' && url.includes('/files?')) {
      store.set(`f${++n}`, '');
      return new Response(JSON.stringify({id: `f${n}`}));
    }
    const id = /files\/([^/?]+)/.exec(url)?.[1] ?? '';
    if (method === 'PATCH') {
      store.set(id, String(init.body));
      return new Response('{}');
    }
    if (url.includes('alt=media')) return store.has(id) ? new Response(store.get(id)) : new Response('', {status: 404});
    return new Response('{}');
  }) as unknown as typeof fetch;
  return {f, calls};
}

describe('Drive', () => {
  it('creates the folder and files, then reads back what it writes', async () => {
    const {f, calls} = fakeFetch();
    const drive = new Drive('TOKEN', f);
    const ids = await createFamilyFiles(drive);
    expect(ids.folder).toBe('f1');
    expect(ids.main).toBeTruthy();
    const remote = familyRemote(drive, ids)!;
    await remote.write('family', 'locked-bytes');
    expect(await remote.read('family')).toBe('locked-bytes');
    expect(await remote.read('inbox')).toBeNull();
    expect(calls.every(c => c.auth === 'Bearer TOKEN')).toBe(true);
    expect(calls.every(c => c.url.startsWith('https://www.googleapis.com/'))).toBe(true);
  });
});

describe('the recovery sheet’s link copy', () => {
  it('is made where asked (or in My Drive), and opened to anyone with the link, not findable', async () => {
    const {f, calls} = fakeFetch();
    const drive = new Drive('TOKEN', f);
    await drive.createFile('potli-recovery', '', '');
    expect(calls[0].body).not.toContain('parents');
    await drive.createFile('potli-recovery', 'FOLDER', '');
    expect(calls[1].body).toContain('"parents":["FOLDER"]');
    await drive.shareWithAnyone('f1');
    const share = calls[2];
    expect(share.url).toContain('/files/f1/permissions');
    expect(JSON.parse(share.body)).toEqual({role: 'reader', type: 'anyone', allowFileDiscovery: false});
  });

  it('downloads with no sign-in, sending only the site so the key works', async () => {
    const seen: Array<{url: string; init: RequestInit}> = [];
    const f = (async (url: string, init: RequestInit) => {
      seen.push({url, init});
      return url.includes('/GONE') ? new Response('', {status: 404}) : new Response('locked');
    }) as unknown as typeof fetch;
    expect(await Drive.readPublic('F1', 'KEY', f)).toBe('locked');
    expect(await Drive.readPublic('GONE', 'KEY', f)).toBeNull();
    expect(seen[0].url).toBe('https://www.googleapis.com/drive/v3/files/F1?alt=media&key=KEY');
    expect(seen[0].init.headers).toBeUndefined();
    expect(seen[0].init.referrerPolicy).toBe('strict-origin');
    expect(seen[0].init.credentials).toBe('omit');
  });
});

describe('the link copy’s mark', () => {
  it('is written as a Drive property', async () => {
    const {f, calls} = fakeFetch();
    await new Drive('TOKEN', f).setLinkMark('F1', 'abc');
    expect(calls[0].method).toBe('PATCH');
    expect(calls[0].url).toBe('https://www.googleapis.com/drive/v3/files/F1?fields=id');
    expect(JSON.parse(calls[0].body)).toEqual({properties: {potliMark: 'abc'}});
  });

  it('is read with no sign-in; gone or in the bin reads as null', async () => {
    const seen: Array<{url: string; init: RequestInit}> = [];
    const f = (async (url: string, init: RequestInit) => {
      seen.push({url, init});
      if (url.includes('/GONE')) return new Response('', {status: 404});
      if (url.includes('/BIN')) return new Response(JSON.stringify({trashed: true, properties: {potliMark: 'abc'}}));
      if (url.includes('/BARE')) return new Response(JSON.stringify({trashed: false}));
      if (url.includes('/KEYLESS')) return new Response('', {status: 403});
      return new Response(JSON.stringify({trashed: false, properties: {potliMark: 'abc'}}));
    }) as unknown as typeof fetch;
    expect(await Drive.publicLinkMark('F1', 'KEY', f)).toBe('abc');
    expect(await Drive.publicLinkMark('GONE', 'KEY', f)).toBeNull();
    expect(await Drive.publicLinkMark('BIN', 'KEY', f)).toBeNull();
    expect(await Drive.publicLinkMark('BARE', 'KEY', f)).toBe('');
    await expect(Drive.publicLinkMark('KEYLESS', 'KEY', f)).rejects.toThrow();
    expect(seen[0].url).toBe('https://www.googleapis.com/drive/v3/files/F1?fields=trashed,properties&key=KEY');
    expect(seen[0].init.headers).toBeUndefined();
    expect(seen[0].init.credentials).toBe('omit');
  });
});

describe('who can open the family copy', () => {
  const ids = {folder: 'FOLDER', files: {family: 'F1', inbox: 'F2'}} as unknown as import('./drive').DriveFiles;
  const perms: Record<string, Array<Record<string, string>>> = {
    FOLDER: [
      {id: 'p-owner', type: 'user', role: 'owner', emailAddress: 'Mom@example.com', displayName: 'Mom'},
      {id: 'p-dad', type: 'user', role: 'writer', emailAddress: 'dad@example.com', displayName: 'Dad'},
    ],
    F1: [
      {id: 'p-owner', type: 'user', role: 'owner', emailAddress: 'mom@example.com'},
      {id: 'p-dad', type: 'user', role: 'writer', emailAddress: 'dad@example.com'},
      {id: 'p-link', type: 'anyone', role: 'reader'},
    ],
    F2: [{id: 'p-owner', type: 'user', role: 'owner', emailAddress: 'mom@example.com'}],
  };
  function fake() {
    const deleted: string[] = [];
    const f = (async (url: string, init: RequestInit) => {
      const m = /files\/([^/]+)\/permissions(?:\/([^/?]+))?/.exec(url)!;
      if (init.method === 'DELETE') {
        deleted.push(`${m[1]}/${m[2]}`);
        // Removing it from the folder also removes the inherited copy on its files.
        return new Response(null, {status: m[1] === 'FOLDER' ? 204 : 404});
      }
      return new Response(JSON.stringify({permissions: perms[m[1]]}));
    }) as unknown as typeof fetch;
    return {drive: new Drive('T', f), deleted};
  }

  it('lists each person once, owner first, and shows link sharing', async () => {
    const {drive} = fake();
    const list = await listAccess(drive, ids);
    expect(list.map(a => [a.kind, a.email, a.role])).toEqual([
      ['user', 'mom@example.com', 'owner'],
      ['anyone', '', 'reader'],
      ['user', 'dad@example.com', 'writer'],
    ]);
    expect(list[2].grants).toHaveLength(2);
  });

  it('removes from the folder first and refuses to remove the owner', async () => {
    const {drive, deleted} = fake();
    const list = await listAccess(drive, ids);
    await removeAccess(drive, ids, list[2]);
    expect(deleted).toEqual(['FOLDER/p-dad', 'F1/p-dad']);
    await expect(removeAccess(drive, ids, list[0])).rejects.toThrow();
  });
});

describe('adding the Gmail a new phone will use', () => {
  function fake(answer: (target: string) => number, perms: Array<{id: string; type: string; role: string; emailAddress?: string}> = []) {
    const shared: Array<{target: string; url: string; body: string}> = [];
    const f = (async (url: string, init: RequestInit) => {
      const target = /files\/([^/?]+)/.exec(url)![1];
      if (url.includes('fields=parents')) return new Response(JSON.stringify({parents: ['FOLDER']}));
      if (init.method === 'POST') {
        shared.push({target, url, body: String(init.body)});
        const status = answer(target);
        return new Response(status === 200 ? '{}' : null, {status});
      }
      return new Response(JSON.stringify({permissions: perms}));
    }) as unknown as typeof fetch;
    return {drive: new Drive('T', f), shared};
  }

  it('shares the family folder with no email from Google', async () => {
    const {drive, shared} = fake(() => 200);
    expect(await shareFamily(drive, {folder: 'FOLDER', main: 'F1'}, ' Nikka@Gmail.com ')).toBe('ok');
    expect(shared).toHaveLength(1);
    expect(shared[0].target).toBe('FOLDER');
    expect(shared[0].url).toContain('sendNotificationEmail=false');
    expect(JSON.parse(shared[0].body)).toEqual({role: 'writer', type: 'user', emailAddress: 'nikka@gmail.com'});
  });

  it('does nothing for an address that can already open it', async () => {
    const {drive, shared} = fake(() => 200, [{id: 'p', type: 'user', role: 'owner', emailAddress: 'mom@gmail.com'}]);
    expect(await shareFamily(drive, {folder: 'FOLDER', main: 'F1'}, 'mom@gmail.com')).toBe('ok');
    expect(shared).toEqual([]);
  });

  it('says so when Google knows no account with that address', async () => {
    const {drive} = fake(() => 400);
    expect(await shareFamily(drive, {folder: 'FOLDER', main: 'F1'}, 'nika@gmial.com')).toBe('not-google');
  });

  it('shares the family file when this phone cannot reach the folder', async () => {
    const {drive, shared} = fake(t => (t === 'FOLDER' ? 403 : 200));
    expect(await shareFamily(drive, {folder: '', main: 'F1'}, 'nikka@gmail.com')).toBe('ok');
    expect(shared.map(s => s.target)).toEqual(['FOLDER', 'F1']);
  });
});

describe('folder name', () => {
  it('is named after the family, cleaned, with a plain fallback', async () => {
    const {folderName} = await import('./drive');
    expect(folderName('Sharma family')).toBe('Potli – Sharma family (locked)');
    expect(folderName(' In/laws\n')).toBe('Potli – Inlaws (locked)');
    expect(folderName('')).toBe('Potli family copy (locked)');
  });
});

describe('tidying Google Drive', () => {
  const F = 'application/vnd.google-apps.folder';
  const all: DriveItem[] = [
    {id: 'fold', name: 'Potli – Sharma (locked)', mimeType: F},
    {id: 'main', name: 'potli-family', mimeType: 'application/octet-stream', parents: ['fold']},
    {id: 'oldfam', name: 'potli-family', mimeType: 'application/octet-stream', parents: ['fold']},
    {id: 'docs0', name: 'potli-docs-0', mimeType: 'application/octet-stream', parents: ['fold']},
    {id: 'test1', name: 'Potli family copy (locked)', mimeType: F},
    {id: 'test1f', name: 'potli-family', mimeType: 'application/octet-stream', parents: ['test1']},
    {id: 'loose', name: 'potli-family', mimeType: 'application/octet-stream', parents: ['root']},
  ];
  it('keeps the family folder and file; old files in it go only once every phone moved on', () => {
    const ids = {folder: 'fold', main: 'main'};
    expect(leftovers(all, ids, false).inFolder).toEqual([]);
    expect(leftovers(all, ids, true).inFolder.map(f => f.id)).toEqual(['oldfam', 'docs0']);
  });
  it('lists other Potli folders once (not their files) and loose files', () => {
    expect(leftovers(all, {folder: 'fold', main: 'main'}, true).elsewhere.map(f => f.id)).toEqual(['test1', 'loose']);
  });
  it('a joined phone (no folder of its own) never tidies', () => {
    expect(leftovers(all, {folder: '', main: 'main'}, true)).toEqual({inFolder: [], elsewhere: []});
  });
});

describe('big family files', () => {
  it('over Google simple-upload limit, the write goes as a resumable upload', async () => {
    const calls: Array<{url: string; method: string; size: number}> = [];
    const UP = 'https://www.googleapis.com/upload/drive/v3/files/main1';
    const f = (async (url: string, init: RequestInit) => {
      calls.push({url, method: init.method ?? 'GET', size: String(init.body ?? '').length});
      if (init.method === 'PATCH' && url.includes('uploadType=resumable')) return new Response('{}', {headers: {Location: `${UP}?uploadType=resumable&upload_id=abc`}});
      return new Response(JSON.stringify({id: 'main1', version: '7'}));
    }) as unknown as typeof fetch;
    const drive = new Drive('TOKEN', f);
    expect(await drive.update('main1', 'small')).toBe('7');
    expect(calls[0].url).toContain('uploadType=media');
    calls.length = 0;
    expect(await drive.update('main1', 'x'.repeat(6_000_000))).toBe('7');
    expect(calls.map(c => c.method)).toEqual(['PATCH', 'PUT']);
    expect(calls[1].url).toContain('upload_id=abc');
    expect(calls[1].size).toBe(6_000_000);
  });
});

describe('quietSince', () => {
  const now = Date.parse('2026-12-20T00:00:00Z');
  const F = 'application/vnd.google-apps.folder';
  const all: DriveItem[] = [
    {id: 'oldfold', name: 'Potli – test', mimeType: F, modifiedTime: '2026-12-01T00:00:00Z'},
    {id: 'oldfile', name: 'potli-copy', mimeType: 'text/plain', parents: ['oldfold'], modifiedTime: '2026-12-02T00:00:00Z'},
    {id: 'livefold', name: 'Potli – in-laws', mimeType: F, modifiedTime: '2026-12-01T00:00:00Z'},
    {id: 'livefile', name: 'potli-copy', mimeType: 'text/plain', parents: ['livefold'], modifiedTime: '2026-12-19T23:00:00Z'},
    {id: 'newfold', name: 'Potli – new', mimeType: F, modifiedTime: '2026-12-18T00:00:00Z'},
  ];
  it('takes only folders nothing changed in for a week', () => {
    const elsewhere = all.filter(f => !f.parents);
    expect(quietSince(elsewhere, all, now).map(f => f.id)).toEqual(['oldfold']);
  });
  it('keeps what leftovers is told to keep (the second backup)', () => {
    const r = leftovers(all, {folder: 'fam', main: 'main'}, true, ['oldfile', 'oldfold']);
    expect(r.elsewhere.map(f => f.id)).toEqual(['livefold', 'newfold']);
  });
  it('never takes another family on this phone, even one quiet for weeks in the same Google account', () => {
    const r = leftovers(all, {folder: 'fam', main: 'main'}, true, ['oldfold']);
    expect(r.elsewhere.map(f => f.id)).toEqual(['livefold', 'newfold']);
    expect(quietSince(r.elsewhere, all, now)).toEqual([]);
  });
});
