import type {Item} from './types';
import {phrase} from '../i18n/phrase';

/**
 * "If something happens to me" (Potli plan, later ideas): a few lines per person
 * for the family, such as who to call first and where the will is kept. It is an
 * ordinary entry of kind 'note', so it is locked, signed and shared like every other
 * entry, only its owner or caretaker can change it, and the person holding the
 * Family Recovery Sheet sees it too (sync/heir.ts copies every entry's facts).
 * It never holds a PIN or password: everything in it is a plain fact.
 *
 * Kshitij, 15 Dec: take options away. So there is no blank page to fill: four
 * fixed questions, each one optional, and one note per person.
 */
export const NOTE_TITLE = phrase('If something happens to me');

export interface NoteQuestion {
  /** The name the answer is saved under, shown above it when the family reads the note. */
  fact: string;
  /** The question above the box. */
  label: string;
  /** The grey line under the question. */
  description?: string;
}

export const NOTE_QUESTIONS: NoteQuestion[] = [
  {
    fact: phrase('Call first'),
    label: phrase('Who should the family call first?'),
    description: phrase('A person, a bank or an office, with the phone number'),
  },
  {
    fact: phrase('Will and important papers'),
    label: phrase('Where are the will and important papers kept?'),
    description: phrase('For example, the cupboard at home, a bank locker, or with a lawyer'),
  },
  {
    fact: phrase('Helps with money and legal matters'),
    label: phrase('Who helps with money and legal matters?'),
    description: phrase('A CA, lawyer or advisor, with the phone number'),
  },
  {
    fact: phrase('Anything else'),
    label: phrase('Anything else the family should know'),
  },
];

/** Longest answer kept, so one note stays a note. */
export const NOTE_MAX = 500;

/** A person's note, if they have written one (the oldest, should two phones have made one at once). */
export function noteOf(items: Item[], memberId: string): Item | undefined {
  return items.find(i => i.type === 'note' && !i.inBin && i.ownerId === memberId);
}

/** The note's answers by question, for the boxes. */
export function noteAnswers(note: Item | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  for (const q of NOTE_QUESTIONS) out[q.fact] = note?.facts.find(([k]) => k === q.fact)?.[1] ?? '';
  return out;
}

/** The answers as an entry's facts, in the questions' order; empty answers are left out. */
export function noteFacts(answers: Record<string, string>): Array<[string, string]> {
  return NOTE_QUESTIONS.map(q => [q.fact, (answers[q.fact] ?? '').trim().slice(0, NOTE_MAX)] as [string, string]).filter(([, v]) => v);
}

/** The note as saved: a new entry, or the same entry with new answers. */
export function buildNote(args: {id: string; ownerId: string; caretakerId?: string; answers: Record<string, string>; before?: Item}): Item {
  const {before} = args;
  return {
    ...(before ?? {}),
    id: before?.id ?? args.id,
    type: 'note',
    title: NOTE_TITLE,
    ownerId: before?.ownerId ?? args.ownerId,
    ...(before?.caretakerId ?? args.caretakerId ? {caretakerId: before?.caretakerId ?? args.caretakerId} : {}),
    facts: noteFacts(args.answers),
    secrets: [],
  };
}
