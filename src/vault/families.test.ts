import 'fake-indexeddb/auto';
import {afterEach, beforeEach, describe, expect, it} from 'vitest';
import {FIRST_DB, IndexedKV} from './storage';
import {chooseFamily, currentFamily, dropFamily, FAMILY_LABEL, familyCards, familyList, findFamilies, hasSeveralFamilies, peekOtherFamilies, perFamily, SETTING, startAnotherFamily} from './families';

const opened: IndexedKV[] = [];
async function open(name: string): Promise<IndexedKV> {
  const kv = await IndexedKV.open(name);
  opened.push(kv);
  return kv;
}

beforeEach(() => localStorage.clear());
afterEach(async () => {
  for (const kv of opened.splice(0)) await kv.destroy();
});

describe('one family (as before)', () => {
  it('opens the first database and keeps the plain keys', () => {
    expect(currentFamily()).toBe(FIRST_DB);
    expect(familyList()).toEqual([FIRST_DB]);
    expect(hasSeveralFamilies()).toBe(false);
    expect(perFamily('potli-google')).toBe('potli-google');
    expect(localStorage.getItem('potli-families')).toBeNull();
  });
});

describe('another family', () => {
  it('gets its own database and opens next', () => {
    const db = startAnotherFamily(() => 'inlaws01');
    expect(db).toBe('potli-inlaws01');
    expect(currentFamily()).toBe(db);
    expect(familyList()).toEqual([FIRST_DB, db]);
    expect(hasSeveralFamilies()).toBe(true);
    expect(perFamily('potli-google')).toBe('potli-google:potli-inlaws01');
    expect(perFamily('potli-google', FIRST_DB)).toBe('potli-google');
  });

  it('switches back and forth', () => {
    const db = startAnotherFamily(() => 'inlaws01');
    chooseFamily(FIRST_DB);
    expect(currentFamily()).toBe(FIRST_DB);
    chooseFamily('potli-notthere');
    expect(currentFamily()).toBe(FIRST_DB);
    chooseFamily(db);
    expect(currentFamily()).toBe(db);
  });

  it('erasing one opens the other; erasing the last leaves nothing', () => {
    const db = startAnotherFamily(() => 'inlaws01');
    expect(dropFamily(db)).toBe(FIRST_DB);
    expect(familyList()).toEqual([FIRST_DB]);
    expect(dropFamily(FIRST_DB)).toBeNull();
    expect(localStorage.getItem('potli-families')).toBeNull();
  });

  it('erasing the first keeps the other open', () => {
    const db = startAnotherFamily(() => 'inlaws01');
    chooseFamily(FIRST_DB);
    expect(dropFamily(FIRST_DB)).toBe(db);
    expect(currentFamily()).toBe(db);
    expect(familyList()).toEqual([db]);
  });

  it('ignores names that are not family databases', () => {
    localStorage.setItem('potli-families', JSON.stringify({list: ['potli', 'evil<script>', 'potli-inlaws01'], current: 'other'}));
    expect(familyList()).toEqual(['potli', 'potli-inlaws01']);
    expect(currentFamily()).toBe('potli');
  });
});

describe('reading families without opening them', () => {
  it('names each family and who opens it', async () => {
    const first = await open(FIRST_DB);
    await first.set('device', {memberName: 'Kshitij'});
    await first.set(SETTING + FAMILY_LABEL, 'Shrivastava family');
    const db = startAnotherFamily(() => 'inlaws01');
    const cards = await familyCards();
    expect(cards).toEqual([
      {db: FIRST_DB, name: 'Shrivastava family', member: 'Kshitij', isSetUp: true, isOpen: false},
      {db, name: '', member: '', isSetUp: false, isOpen: true},
    ]);
    // Reading a family not made yet does not make it.
    expect((await indexedDB.databases()).map(d => d.name)).not.toContain(db);
  });

  it('reads the other families, not the open one', async () => {
    const first = await open(FIRST_DB);
    await first.set(SETTING + 'driveFiles', {folder: 'folder-a', main: 'main-a'});
    startAnotherFamily(() => 'inlaws01');
    expect(await peekOtherFamilies([SETTING + 'driveFiles'])).toEqual([[{folder: 'folder-a', main: 'main-a'}]]);
  });

  it('finds family databases the list lost', async () => {
    await findFamilies(['potli', 'potli-inlaws01', 'something-else']);
    expect(familyList()).toEqual(['potli', 'potli-inlaws01']);
  });

  it('erases only its own family', async () => {
    const first = await open(FIRST_DB);
    await first.set('device', {memberName: 'Kshitij'});
    const other = await open('potli-inlaws01');
    await other.set('device', {memberName: 'Kshitij'});
    await other.destroy();
    const names = (await indexedDB.databases()).map(d => d.name);
    expect(names).toContain(FIRST_DB);
    expect(names).not.toContain('potli-inlaws01');
  });
});
