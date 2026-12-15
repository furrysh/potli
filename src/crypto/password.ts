import {argon2id} from 'hash-wasm';

/**
 * Master password → key with Argon2id at 64 MiB (security review F3), so a
 * thief guessing passwords gets only a few tries per second per computer.
 * The password is only the fallback: fingerprint (passkey PRF) is the main lock.
 */
export interface PasswordParams {
  salt: string; // base64url, 16 bytes
  memoryKiB: number;
  iterations: number;
}

export const DEFAULT_MEMORY_KIB = 64 * 1024;
export const DEFAULT_ITERATIONS = 3;

export async function passwordKey(password: string, salt: Uint8Array, memoryKiB = DEFAULT_MEMORY_KIB, iterations = DEFAULT_ITERATIONS): Promise<Uint8Array> {
  return argon2id({
    password: cleanPassword(password),
    salt,
    parallelism: 1,
    iterations,
    memorySize: memoryKiB,
    hashLength: 32,
    outputType: 'binary',
  });
}

/** "Lotus  kettle Rain mango " and "lotus kettle rain mango" are the same password. */
export function cleanPassword(password: string): string {
  return password.normalize('NFC').trim().toLowerCase().split(/\s+/).join(' ');
}

const EXAMPLE = 'lotus kettle rain mango';

/**
 * At least four different real words, or 16 characters that are not mostly the
 * same few: easy to remember, slow to guess. Someone who copies a phone's storage
 * can guess passwords on their own computers without the three-try limit
 * (security audit finding 9), so "a a a a", "1111111111111111" and the example
 * itself are refused.
 */
export function passwordProblem(password: string): string | null {
  const p = cleanPassword(password);
  if (p === EXAMPLE) return 'Use at least four words, for example: lotus kettle rain mango (but choose your own).';
  const words = new Set(p.split(' ').filter(w => [...w].length >= 2));
  if (words.size >= 4 || ([...p].length >= 16 && new Set(p.replace(/ /g, '')).size >= 8)) return null;
  return 'Use at least four words, for example: lotus kettle rain mango (but choose your own).';
}


/** Everyday words, easy to read aloud, spell and type on any phone keyboard (about 9 bits each). */
const SUGGEST_WORDS = (
  'apple mango banana grape lemon orange papaya guava melon cherry peach plum pear coconut onion potato tomato ' +
  'carrot garlic ginger pepper pumpkin cabbage spinach peas beans rice wheat bread butter cheese honey sugar ' +
  'salt tea coffee milk curd juice water soup cake biscuit candy jam tiger lion horse camel zebra monkey donkey ' +
  'rabbit parrot pigeon sparrow eagle peacock duck goose hen cow goat sheep deer bear fox wolf frog fish shark ' +
  'whale turtle snail ant bee spider butterfly owl crow swan tortoise kitten puppy elephant dolphin squirrel ' +
  'river ocean lake pond hill mountain valley forest jungle desert island beach sand stone rock pebble cloud ' +
  'rain storm thunder snow wind sun moon star sky earth field garden meadow cave volcano rainbow sunset sunrise ' +
  'breeze dew mist fog frost red blue green yellow pink purple brown black white golden silver gray violet ' +
  'maroon table chair sofa bed pillow blanket carpet curtain window door wall roof floor stairs lamp candle ' +
  'mirror clock basket bucket bottle cup plate bowl spoon fork knife kettle pot pan stove oven fridge fan radio ' +
  'phone camera pencil pen paper book letter stamp envelope bag box key lock bell drum flute guitar piano violin ' +
  'shirt coat hat cap shoe sock glove scarf saree ring watch button belt pocket umbrella towel soap comb brush ' +
  'car bus train plane ship boat bicycle truck rocket wagon cart tractor school temple market bank hospital ' +
  'station bridge road street village town city farm park library museum palace castle tower tent hut house ' +
  'cottage doctor teacher farmer baker tailor painter singer dancer sailor pilot driver poet king queen prince ' +
  'princess captain happy brave calm kind bright quiet gentle clever proud lucky sweet fresh warm cool soft ' +
  'early cricket football tennis hockey chess kite ball bat game puzzle music song dance story drawing picnic ' +
  'festival holiday birthday lotus rose jasmine lily tulip daisy marigold sunflower orchid tulsi neem banyan ' +
  'bamboo palm pine oak maple leaf flower seed root branch grass copper iron gold diamond pearl ruby emerald ' +
  'crystal marble monday tuesday friday sunday summer winter spring autumn morning evening night noon one two ' +
  'three four five six seven eight nine ten twenty hundred pizza noodle samosa idli dosa ladoo halwa kheer ' +
  'pickle chutney paratha biryani pulao khichdi anchor arrow badge banner barrel beacon blossom bonnet buckle ' +
  'bundle cabin canal canoe cannon canvas cedar circle cobweb compass cradle crown cushion dragon feather fiddle ' +
  'fountain gadget gravel hammer harbor helmet ladder lantern magnet medal nectar needle orbit paddle parcel ' +
  'pillar planet puddle quilt ribbon saddle shovel signal silk sleeve spark statue sticker thimble ticket timber ' +
  'tunnel whistle wizard yarn zipper'
).split(' ');

/** A random whole number below `n`, without favouring any (rejection sampling). */
function randomBelow(n: number): number {
  const limit = Math.floor(0x1_0000_0000 / n) * n;
  const buf = new Uint32Array(1);
  do {
    crypto.getRandomValues(buf);
  } while (buf[0] >= limit);
  return buf[0] % n;
}

/**
 * Four different everyday words chosen at random, so nobody has to invent a
 * password (Kshitij, 15 Dec: Potli decides, the family writes it down). Random
 * words are much harder to guess than ones a person picks.
 */
export function suggestPassword(): string {
  for (;;) {
    const words = new Set<string>();
    while (words.size < 4) words.add(SUGGEST_WORDS[randomBelow(SUGGEST_WORDS.length)]);
    const p = [...words].join(' ');
    if (!passwordProblem(p)) return p;
  }
}

/** How many different words a suggestion can use (for tests). */
export const SUGGEST_WORD_COUNT = new Set(SUGGEST_WORDS).size;
