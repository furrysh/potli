import {canonical, hash} from '../crypto/sodium';

const WORDS = [
  'mango', 'river', 'tiger', 'lotus', 'kite', 'drum', 'rain', 'chai',
  'peacock', 'banyan', 'temple', 'market', 'monsoon', 'saffron', 'pepper', 'jasmine',
  'elephant', 'bicycle', 'lantern', 'coconut', 'ladder', 'pillow', 'garden', 'thunder',
  'pebble', 'candle', 'basket', 'mirror', 'violin', 'turtle', 'window', 'harbour',
  'cricket', 'parrot', 'orange', 'button', 'rocket', 'cotton', 'meadow', 'silver',
  'tulsi', 'kettle', 'pocket', 'feather', 'island', 'blanket', 'compass', 'ginger',
  'honey', 'bridge', 'castle', 'zebra', 'wallet', 'tomato', 'yellow', 'shadow',
  'valley', 'sparrow', 'teacup', 'planet', 'oyster', 'dolphin', 'marble', 'kitten',
];

/**
 * Six easy words both phones show during an in-person invite (review F4).
 * BLAKE2b of the one-time invite secret and both devices' public keys, so a
 * device swapped in by someone else shows different words. 36 bits: enough
 * for a check done face to face within minutes.
 */
export function sixWords(inviteSecret: Uint8Array, ...publicKeys: string[]): string[] {
  const h = hash(canonical(['potli/six-words/v1', Array.from(inviteSecret).join(','), ...publicKeys]), 8);
  return Array.from(h.slice(0, 6), b => WORDS[b % WORDS.length]);
}
