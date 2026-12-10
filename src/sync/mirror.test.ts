import {describe, expect, it} from 'vitest';
import {copyToMirror, MIRROR_EVERY_MS, readMirror, type MirrorKept} from './mirror';

function fakeDrive() {
  const files = new Map<string, string>([['main', 'family v1']]);
  let version = 1;
  return {
    files,
    bump(text: string) {
      files.set('main', text);
      version++;
    },
    version: async (id: string) => (id === 'main' ? String(version) : '1'),
    read: async (id: string) => files.get(id) ?? null,
    update: async (id: string, text: string) => void files.set(id, text),
  };
}

describe('second backup', () => {
  const kept: MirrorKept = {folder: 'f2', file: 'copy', version: '', at: 0};

  it('copies the family file, then only when it changed and the last copy is old enough', async () => {
    const d = fakeDrive();
    const first = await copyToMirror(d, 'main', kept, 1_000_000);
    expect(d.files.get('copy')).toBe('family v1');
    expect(first).toMatchObject({version: '1', at: 1_000_000});
    d.bump('family v2');
    expect(await copyToMirror(d, 'main', first!, 1_000_000 + 1000)).toBeNull();
    expect(d.files.get('copy')).toBe('family v1');
    const later = await copyToMirror(d, 'main', first!, 1_000_000 + MIRROR_EVERY_MS);
    expect(d.files.get('copy')).toBe('family v2');
    expect(later?.version).toBe('2');
  });

  it('never copies a file onto itself (after switching to the backup)', async () => {
    const d = fakeDrive();
    expect(await copyToMirror(d, 'copy', kept, 10 ** 9, true)).toBeNull();
  });

  it('reads only a well-formed note', () => {
    expect(readMirror(JSON.stringify({file: 'copy', deviceId: 'd', by: 'Dad', at: new Date(0).toISOString()}))?.by).toBe('Dad');
    expect(readMirror('null')).toBeNull();
    expect(readMirror('{"file":""}')).toBeNull();
    expect(readMirror('not json')).toBeNull();
  });
});
