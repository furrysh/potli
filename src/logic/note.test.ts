import {describe, expect, test} from 'vitest';
import {buildNote, NOTE_MAX, NOTE_QUESTIONS, NOTE_TITLE, noteAnswers, noteFacts, noteOf} from './note';
import type {Item} from './types';
import {identityKey} from './duplicates';
import {heirSnapshot} from '../sync/heir';

const [call, papers, , other] = NOTE_QUESTIONS.map(q => q.fact);

function entry(over: Partial<Item>): Item {
  return {id: 'x', type: 'bank', title: 'SBI savings', ownerId: 'mom', facts: [], secrets: [], ...over};
}

describe('If something happens to me note', () => {
  test('keeps answers in the questions’ order and drops empty ones', () => {
    expect(noteFacts({[other]: ' Feed the cat ', [call]: 'Ravi, 98xxxx', [papers]: '  '})).toEqual([
      [call, 'Ravi, 98xxxx'],
      [other, 'Feed the cat'],
    ]);
  });

  test('cuts a very long answer', () => {
    expect(noteFacts({[call]: 'a'.repeat(NOTE_MAX + 50)})[0][1]).toHaveLength(NOTE_MAX);
  });

  test('a new note belongs to its person and holds no secret', () => {
    const n = buildNote({id: 'n1', ownerId: 'nani', caretakerId: 'mom', answers: {[call]: 'Mom'}});
    expect(n).toMatchObject({id: 'n1', type: 'note', title: NOTE_TITLE, ownerId: 'nani', caretakerId: 'mom', secrets: [], facts: [[call, 'Mom']]});
  });

  test('changing a note keeps the same entry and owner', () => {
    const before = buildNote({id: 'n1', ownerId: 'dad', answers: {[call]: 'Bank'}});
    const after = buildNote({id: 'other', ownerId: 'someone-else', answers: {[papers]: 'Locker'}, before});
    expect(after).toMatchObject({id: 'n1', ownerId: 'dad', facts: [[papers, 'Locker']]});
    expect(after.caretakerId).toBeUndefined();
  });

  test('finds each person’s note, never one in the Bin', () => {
    const items = [entry({}), entry({id: 'b', type: 'note', ownerId: 'mom', inBin: true}), entry({id: 'c', type: 'note', ownerId: 'dad'})];
    expect(noteOf(items, 'mom')).toBeUndefined();
    expect(noteOf(items, 'dad')?.id).toBe('c');
    expect(noteAnswers(noteOf(items, 'dad'))[call]).toBe('');
  });

  test('is never treated as a duplicate of another note', () => {
    expect(identityKey({type: 'note'})).toBeNull();
  });

  test('reaches the person holding the recovery sheet', () => {
    const note = buildNote({id: 'n1', ownerId: 'dad', answers: {[papers]: 'Steel cupboard'}});
    const copy = heirSnapshot({family: 'Sharma', members: [{id: 'dad', name: 'Dad', relation: 'Father'}], items: [note]});
    expect(copy.items[0]).toMatchObject({type: 'note', facts: [[papers, 'Steel cupboard']]});
  });
});
