import {b64, fromB64, hash, random, utf8} from './sodium';

/**
 * Fingerprint or face unlock (security review F3): a passkey with the WebAuthn
 * PRF extension. The phone's security chip turns a fixed salt into a secret
 * only after the fingerprint matches; Potli uses that secret to unlock this
 * device's key. Nothing about the fingerprint itself ever reaches Potli.
 */
export interface PasskeyRecord {
  credentialId: string; // base64url
  prfSalt: string; // base64url, 32 bytes
}

export type PasskeyResult =
  | {ok: true; secret: Uint8Array; record: PasskeyRecord}
  | {ok: false; reason: 'unsupported' | 'cancelled' | 'no-prf' | 'failed'; detail?: string};

export function passkeysAvailable(): boolean {
  return typeof window !== 'undefined' && 'PublicKeyCredential' in window && !!navigator.credentials;
}

const ab = (u: Uint8Array): ArrayBuffer => u.slice().buffer as ArrayBuffer;

/** PRF output → 32-byte key, separated from any other use of the same output. */
export function prfToKey(prfOutput: Uint8Array): Uint8Array {
  return hash(prfOutput, 32, hash(utf8('potli/prf-unlock/v1'), 32));
}

function reasonFor(e: unknown): PasskeyResult {
  const name = e instanceof DOMException ? e.name : '';
  if (name === 'NotAllowedError' || name === 'AbortError') return {ok: false, reason: 'cancelled'};
  if (name === 'NotSupportedError' || name === 'SecurityError') return {ok: false, reason: 'unsupported', detail: name};
  return {ok: false, reason: 'failed', detail: e instanceof Error ? e.message : String(e)};
}

type PrfResults = {prf?: {enabled?: boolean; results?: {first?: ArrayBuffer}}};

/** Creates the passkey and returns its PRF secret (asks for the fingerprint once or twice). */
export async function createPasskey(memberName: string): Promise<PasskeyResult> {
  if (!passkeysAvailable()) return {ok: false, reason: 'unsupported'};
  const prfSalt = random(32);
  try {
    const cred = (await navigator.credentials.create({
      publicKey: {
        rp: {name: 'Potli'},
        user: {id: ab(random(16)), name: `${memberName} (Potli)`, displayName: memberName},
        challenge: ab(random(32)),
        pubKeyCredParams: [
          {type: 'public-key', alg: -7},
          {type: 'public-key', alg: -257},
        ],
        authenticatorSelection: {residentKey: 'required', userVerification: 'required'},
        timeout: 120_000,
        extensions: {prf: {eval: {first: ab(prfSalt)}}} as AuthenticationExtensionsClientInputs,
      },
    })) as PublicKeyCredential | null;
    if (!cred) return {ok: false, reason: 'cancelled'};
    const record: PasskeyRecord = {credentialId: b64(new Uint8Array(cred.rawId)), prfSalt: b64(prfSalt)};
    const ext = cred.getClientExtensionResults() as PrfResults;
    if (ext.prf?.results?.first) return {ok: true, secret: prfToKey(new Uint8Array(ext.prf.results.first)), record};
    if (ext.prf?.enabled === false) return {ok: false, reason: 'no-prf'};
    // Many phones only give the secret on the first sign-in, not at creation.
    return unlockWithPasskey(record);
  } catch (e) {
    return reasonFor(e);
  }
}

export async function unlockWithPasskey(record: PasskeyRecord): Promise<PasskeyResult> {
  if (!passkeysAvailable()) return {ok: false, reason: 'unsupported'};
  try {
    const cred = (await navigator.credentials.get({
      publicKey: {
        challenge: ab(random(32)),
        allowCredentials: [{type: 'public-key', id: ab(fromB64(record.credentialId))}],
        userVerification: 'required',
        timeout: 120_000,
        extensions: {prf: {eval: {first: ab(fromB64(record.prfSalt))}}} as AuthenticationExtensionsClientInputs,
      },
    })) as PublicKeyCredential | null;
    if (!cred) return {ok: false, reason: 'cancelled'};
    const first = (cred.getClientExtensionResults() as PrfResults).prf?.results?.first;
    if (!first) return {ok: false, reason: 'no-prf'};
    return {ok: true, secret: prfToKey(new Uint8Array(first)), record};
  } catch (e) {
    return reasonFor(e);
  }
}
