import {describe, expect, it} from 'vitest';
import {createFamilyFiles, Drive, DriveRemote} from './drive';

function fakeFetch() {
  const calls: Array<{url: string; method: string; auth: string; body: string}> = [];
  const store = new Map<string, string>();
  let n = 0;
  const f = (async (url: string, init: RequestInit) => {
    const method = init.method ?? 'GET';
    calls.push({url, method, auth: (init.headers as Record<string, string>).Authorization, body: String(init.body ?? '')});
    if (method === 'POST' && url.includes('/files?')) return new Response(JSON.stringify({id: `f${++n}`}));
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
    const ids = await createFamilyFiles(drive, ['family', 'inbox']);
    expect(ids.folder).toBe('f1');
    const remote = new DriveRemote(drive, ids);
    await remote.write('family', 'locked-bytes');
    expect(await remote.read('family')).toBe('locked-bytes');
    expect(await remote.read('inbox')).toBeNull();
    expect(calls.every(c => c.auth === 'Bearer TOKEN')).toBe(true);
    expect(calls.every(c => c.url.startsWith('https://www.googleapis.com/'))).toBe(true);
  });
});
