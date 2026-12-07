import {mockHash} from './hash';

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
 * Derived from the one-time invite secret. Mock-up hash; the real app derives
 * them with libsodium from the key exchange.
 */
export function sixWords(secret: Uint8Array): string[] {
  const hex = mockHash(Array.from(secret).join(',')) + mockHash('w' + Array.from(secret).join(','));
  const out: string[] = [];
  for (let i = 0; i < 6; i++) out.push(WORDS[parseInt(hex.slice(i * 5, i * 5 + 5), 16) % WORDS.length]);
  return out;
}
