import {describe, expect, it} from 'vitest';
import {markDone, newLostPhoneList, secretsSeen, stepsLeft} from './lostPhone';
import type {Item} from './types';

const item = (id: string, type: Item['type'], secret: string, inBin = false): Item => ({id, type, title: id, ownerId: 'm', facts: [], secrets: secret ? [{label: 'PIN', value: secret, kind: 'pin'}] : [], inBin});

describe('lost phone help', () => {
  const items = [item('login1', 'login', 'x'), item('doc', 'document', ''), item('card1', 'card', '1'), item('old', 'card', '2', true)];

  it('lists entries with a PIN or password, money first, never the Bin', () => {
    expect(secretsSeen(items).map(i => i.id)).toEqual(['card1', 'login1']);
  });

  it('starts with the SIM, the lock from far away and Google, then each entry', () => {
    const list = newLostPhoneList('Ma’s iPhone', 'Ma', items, new Date(0));
    expect(list.steps).toEqual(['sim', 'find', 'google', 'card1', 'login1']);
    expect(list.isIphone).toBe(true);
    expect(newLostPhoneList('Galaxy A15', 'Ma', items).isIphone).toBe(false);
  });

  it('counts what is left, leaving out entries gone since', () => {
    let list = newLostPhoneList('Galaxy A15', 'Ma', items);
    list = markDone(markDone(list, 'sim'), 'sim');
    expect(list.done).toEqual(['sim']);
    expect(stepsLeft(list, items)).toEqual(['find', 'google', 'card1', 'login1']);
    expect(stepsLeft(list, items.filter(i => i.id !== 'login1'))).toEqual(['find', 'google', 'card1']);
  });
});
