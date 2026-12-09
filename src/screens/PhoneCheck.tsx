import {Card} from '@astryxdesign/core/Card';
import {KindChip} from '../components/itemMeta';
import {useState} from 'react';
import {VStack} from '@astryxdesign/core/VStack';
import {Heading} from '@astryxdesign/core/Heading';
import {Text} from '@astryxdesign/core/Text';
import {Button} from '@astryxdesign/core/Button';
import {Banner} from '@astryxdesign/core/Banner';
import {Icon} from '@astryxdesign/core/Icon';
import {FingerPrintIcon} from '@heroicons/react/24/outline';
import {Screen} from '../components/Screen';

type Result = {status: 'success' | 'warning' | 'error'; title: string; description: string};

/**
 * Review F3 asks to test passkey PRF on the family's real phones on Day 2.
 * This makes a real test passkey and reports whether the phone's security
 * chip can hand Potli a secret key (the PRF extension). Nothing is stored.
 */
async function checkPrf(): Promise<Result> {
  if (!window.isSecureContext || !('PublicKeyCredential' in window)) {
    return {status: 'error', title: 'Not available here', description: 'This browser or page cannot use passkeys. Open the Potli link directly in Chrome (Android) or Safari (iPhone).'};
  }
  const random = (n: number) => crypto.getRandomValues(new Uint8Array(n));
  try {
    const cred = (await navigator.credentials.create({
      publicKey: {
        rp: {name: 'Potli phone check'},
        user: {id: random(16), name: 'potli-phone-check', displayName: 'Potli phone check'},
        challenge: random(32),
        pubKeyCredParams: [
          {type: 'public-key', alg: -7},
          {type: 'public-key', alg: -257},
        ],
        authenticatorSelection: {userVerification: 'required', residentKey: 'required'},
        timeout: 120_000,
        extensions: {prf: {eval: {first: random(32)}}} as AuthenticationExtensionsClientInputs,
      },
    })) as PublicKeyCredential | null;
    const prf = (cred?.getClientExtensionResults() as {prf?: {enabled?: boolean}}).prf;
    if (prf?.enabled) {
      return {status: 'success', title: 'This phone works with fingerprint unlock', description: 'Potli can keep its key in the phone’s security chip. You can delete the “Potli phone check” passkey from your password manager.'};
    }
    return {status: 'warning', title: 'Fingerprint works, but not the secure key', description: 'This phone made a passkey but cannot give Potli a secret key with it. Potli would need the four-word password here. Please tell Claude which phone and browser this was.'};
  } catch (e) {
    const name = e instanceof DOMException ? e.name : 'Error';
    if (name === 'NotAllowedError') return {status: 'warning', title: 'Cancelled or not allowed', description: 'The check was cancelled, or this page is not allowed to make passkeys (for example inside a preview window). Try again from the Potli link itself.'};
    return {status: 'error', title: 'The check did not work', description: `The phone said: ${name}. Please tell Claude which phone and browser this was.`};
  }
}

export function PhoneCheck() {
  const [result, setResult] = useState<Result | null>(null);
  const [isRunning, setRunning] = useState(false);
  return (
    <Screen title="Phone check">
      <Card padding={5}>
      <VStack gap={4}>
      <VStack gap={3} hAlign="center">
        <KindChip icon={FingerPrintIcon} tone="pink" size={56} />
        <Heading level={2} justify="center">Can this phone unlock Potli with a fingerprint?</Heading>
        <Text>
          Potli’s main lock is your fingerprint or face. The key stays inside the phone’s security chip, so a stolen copy of Potli cannot be guessed open.
        </Text>
        <Text color="secondary">
          The check makes a test passkey called “Potli phone check”. Your phone will ask for your fingerprint, face or screen lock. Nothing else is saved.
        </Text>
      </VStack>
      <Button
        label="Check this phone"
        variant="primary"
        size="lg"
        width="100%"
        isLoading={isRunning}
        icon={<Icon icon={FingerPrintIcon} />}
        onClick={async () => {
          setRunning(true);
          setResult(await checkPrf());
          setRunning(false);
        }}
      />
      </VStack>
      </Card>
      {result && <Banner status={result.status} title={result.title} description={result.description} />}
    </Screen>
  );
}
