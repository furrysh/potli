// @vitest-environment node
import {beforeAll, describe, expect, it} from 'vitest';
import {cryptoReady} from '../crypto/sodium';
import {DriveRemote, type Drive} from '../google/drive';
import {MemoryKV} from '../vault/storage';
import {Vault} from '../vault/vault';
import {syncOnce} from './engine';
import {findJoinRequest, newInvite, sendJoinRequest} from './invite';
import {moveToOneFile} from './move';
import {movedTo, PackedRemote, unpack, type FileName} from './remote';

const fast = {memoryKiB: 1024, iterations: 1};
beforeAll(cryptoReady);

/** A stand-in Drive: files by id. */
class FakeDrive {
  files = new Map<string, string>();
  n = 0;
  async read(id: string) {
    return this.files.get(id) ?? null;
  }
  async update(id: string, text: string) {
    if (!this.files.has(id)) throw new Error('no file');
    this.files.set(id, text);
  }
  async createFile(_name: string, _parent: string, text: string) {
    const id = `file${String(++this.n).padStart(8, '0')}`;
    this.files.set(id, text);
    return id;
  }
  one(id: string) {
    return new PackedRemote({read: () => this.read(id), write: t => this.update(id, t)});
  }
}

const mom = async () => (await Vault.open(new MemoryKV(), fast)).createFamily({name: 'Mom', relation: '', deviceName: 'phone', password: 'lotus kettle rain mango'});

describe('one family file', () => {
  it('holds the whole family copy, and a new phone joins through it', async () => {
    const drive = new FakeDrive();
    const main = await drive.createFile('potli-family', 'folder', '');
    const m = await mom();
    expect((await syncOnce(m, drive.one(main))).ok).toBe(true);
    expect(drive.files.size).toBe(1);
    const parts = unpack(drive.files.get(main)!)!.parts;
    expect(Object.keys(parts).sort()).toEqual(['bundle-0', 'family']);

    const inv = newInvite(Date.now(), [main], m.identity.deviceId);
    const dad = (await Vault.open(new MemoryKV(), fast)).prepareJoin({memberName: 'Dad', deviceName: 'phone'});
    await sendJoinRequest(drive.one(main), inv, dad.request);
    expect(await findJoinRequest(drive.one(main), inv)).not.toBeNull();
    // Mom's family part survived the new phone's write.
    expect(unpack(drive.files.get(main)!)!.parts.family).toBe(parts.family);
    expect((await syncOnce(m, drive.one(main))).ok).toBe(true);
  });

  it('reports a damaged file instead of overwriting it', async () => {
    const drive = new FakeDrive();
    const main = await drive.createFile('potli-family', 'folder', 'not json');
    expect(await syncOnce(await mom(), drive.one(main))).toMatchObject({ok: false, problem: 'unreadable'});
    expect(drive.files.get(main)).toBe('not json');
  });

  it('moves an older family copy into one file; other phones are told where', async () => {
    const drive = new FakeDrive();
    const old: Record<FileName, string> = {family: await drive.createFile('f', 'folder', ''), inbox: await drive.createFile('i', 'folder', ''), 'bundle-0': await drive.createFile('b', 'folder', '')};
    const m = await mom();
    expect((await syncOnce(m, new DriveRemote(drive as unknown as Drive, old))).ok).toBe(true);
    const before = (await m.load()).items.length;

    // A joined phone (no folder) waits until the family's first phone has moved it.
    expect(await moveToOneFile(drive, {folder: '', files: old})).toEqual({folder: '', files: old});
    const moved = await moveToOneFile(drive, {folder: 'folder', files: old, docs: ['d1']});
    expect(moved.main).toBeTruthy();
    expect(moved.files).toBeUndefined();
    expect(moved.docs).toBeUndefined();
    expect(movedTo(drive.files.get(old.family)!)).toEqual({to: moved.main});
    expect(await moveToOneFile(drive, {folder: '', files: old})).toMatchObject({next: moved.main});

    // The copy carries on from the moved file: same copy number, nothing lost.
    const r = await syncOnce(m, drive.one(moved.main!));
    expect(r).toMatchObject({ok: true, sent: 0});
    expect((await m.load()).items.length).toBe(before);
  });
});
