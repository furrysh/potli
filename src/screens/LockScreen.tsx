import {Card} from '@astryxdesign/core/Card';
import {Layout} from '@astryxdesign/core/Layout';
import {useState} from 'react';
import {Center} from '@astryxdesign/core/Center';
import {VStack} from '@astryxdesign/core/VStack';
import {Heading} from '@astryxdesign/core/Heading';
import {Text} from '@astryxdesign/core/Text';
import {Button} from '@astryxdesign/core/Button';
import {TextInput} from '@astryxdesign/core/TextInput';
import {Icon} from '@astryxdesign/core/Icon';
import {Badge} from '@astryxdesign/core/Badge';
import {FingerPrintIcon} from '@heroicons/react/24/outline';
import {useLock} from '../app/lock';
import {memberName, ME} from '../data/fakeFamily';

export const MAX_TRIES = 10;

/**
 * Fingerprint or face is the main way in (review F3: passkey with PRF, key held
 * by the phone's security chip). The four-word password is only the fallback.
 * Mock-up: the fingerprint button does not check anything yet; see Phone check.
 */
export function LockScreen() {
  const {unlock} = useLock();
  const [usePassword, setUsePassword] = useState(false);
  const [password, setPassword] = useState('');
  const [triesLeft, setTriesLeft] = useState(MAX_TRIES);
  const [isChecking, setChecking] = useState(false);

  const tryPassword = () => {
    // Practice rule: four words, any words. Real app: Argon2id, 64 MiB.
    if (password.trim().split(/\s+/).length >= 4) {
      unlock();
    } else {
      setTriesLeft(t => t - 1);
    }
  };

  return (
    <Layout height="auto" padding={3}>
    <Card variant="purple" padding={6} minHeight="calc(100dvh - 24px)">
    <Center minHeight="calc(100dvh - 72px)">
      <VStack gap={6} hAlign="center" maxWidth={440} width="100%">
        <img src="brand/potli-mark-dark.svg" alt="Potli" width={150} height={150} />
        <VStack gap={1} hAlign="center">
          <Heading level={1} justify="center">
            Hello, {memberName(ME)}
          </Heading>
          <Text color="secondary" justify="center">
            Potli is locked.
          </Text>
        </VStack>
        <VStack gap={3} width="100%">
          <Button
            label="Unlock with fingerprint"
            variant="primary"
            size="lg"
            width="100%"
            isLoading={isChecking}
            icon={<Icon icon={FingerPrintIcon} />}
            onClick={() => {
              setChecking(true);
              setTimeout(unlock, 600);
            }}
          />
          {usePassword ? (
            <VStack gap={3}>
              <TextInput
                type="password"
                label="Your four-word password"
                description="Four simple words with spaces, for example: lotus kettle rain mango"
                value={password}
                onChange={setPassword}
                onEnter={tryPassword}
                size="lg"
                hasAutoFocus
                status={
                  triesLeft < MAX_TRIES
                    ? {type: 'error', message: `That did not work. ${triesLeft} tries left before Potli clears itself from this phone.`}
                    : undefined
                }
              />
              <Button label="Unlock" size="lg" width="100%" onClick={tryPassword} />
            </VStack>
          ) : (
            <Button label="Use my password instead" variant="ghost" size="lg" width="100%" onClick={() => setUsePassword(true)} />
          )}
        </VStack>
        <Text type="supporting" color="secondary" justify="center">
          After 10 wrong passwords, Potli clears itself from this phone. The family copy stays safe.
        </Text>
        <Badge variant="yellow" label="Practice copy: made-up data only" />
      </VStack>
    </Center>
    </Card>
    </Layout>
  );
}
