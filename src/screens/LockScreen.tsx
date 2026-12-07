import {Banner} from '@astryxdesign/core/Banner';
import {attemptState, MAX_PASSWORD_TRIES} from '../logic/attempts';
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

/** Practice password, shown on screen. The real one is never stored anywhere. */
export const PRACTICE_PASSWORD = 'lotus kettle rain mango';

/**
 * Fingerprint or face is the main way in (review F3: passkey with PRF, key held
 * by the phone's security chip). The four-word password is only the fallback.
 * Mock-up: the fingerprint button does not check anything yet; see Phone check.
 */
export function LockScreen() {
  const {unlock} = useLock();
  const [usePassword, setUsePassword] = useState(false);
  const [password, setPassword] = useState('');
  const [wrong, setWrong] = useState(0);
  const [isChecking, setChecking] = useState(false);

  const tryPassword = () => {
    // Real app: Argon2id, 64 MiB. Practice: compare with the shown practice words.
    if (password.trim().toLowerCase().split(/\s+/).join(' ') === PRACTICE_PASSWORD) {
      setWrong(0);
      unlock();
    } else {
      setWrong(w => w + 1);
      setPassword('');
    }
  };

  const state = attemptState(wrong);

  if (state === 'erased') {
    return (
      <Layout height="auto" padding={3}>
        <Card variant="purple" padding={6} minHeight="calc(100dvh - 24px)">
          <Center minHeight="calc(100dvh - 72px)" role="main">
            <VStack gap={5} hAlign="center" maxWidth={440} width="100%">
              <img src="brand/potli-mark-dark.svg" alt="" width={120} height={120} />
              <Heading level={1} justify="center">
                Potli was erased from this phone
              </Heading>
              <Text justify="center">
                The password was wrong {MAX_PASSWORD_TRIES} times, so Potli removed everything it kept on this phone. Nothing was lost: the family copy is safe.
              </Text>
              <Text color="secondary" justify="center">
                To use Potli here again, ask a family member to add this phone with a QR code. Everything comes back from the family copy.
              </Text>
              <Button label="Start again (practice)" variant="secondary" size="lg" width="100%" onClick={() => { setWrong(0); setUsePassword(false); }} />
              <Badge variant="yellow" label="Practice copy: made-up data only" />
            </VStack>
          </Center>
        </Card>
      </Layout>
    );
  }

  return (
    <Layout height="auto" padding={3}>
    <Card variant="purple" padding={6} minHeight="calc(100dvh - 24px)">
    <Center minHeight="calc(100dvh - 72px)" role="main">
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
                description={`Four simple words with spaces. Practice password: ${PRACTICE_PASSWORD}`}
                value={password}
                onChange={setPassword}
                onEnter={tryPassword}
                size="lg"
                hasAutoFocus
              />
              {state === 'warn' && (
                <Banner status="warning" title="That password did not work." description={`${MAX_PASSWORD_TRIES - wrong} tries left.`} />
              )}
              {state === 'last' && (
                <Banner status="error" title="One more wrong password erases Potli from this phone." description="The family copy stays safe. If you are not sure, use your fingerprint instead." />
              )}
              <Button label="Unlock" size="lg" width="100%" onClick={tryPassword} />
            </VStack>
          ) : (
            <Button label="Use my password instead" variant="ghost" size="lg" width="100%" onClick={() => setUsePassword(true)} />
          )}
        </VStack>
        <Text type="supporting" color="secondary" justify="center">
          After {MAX_PASSWORD_TRIES} wrong passwords, Potli erases itself from this phone. The family copy stays safe.
        </Text>
        <Badge variant="yellow" label="Practice copy: made-up data only" />
      </VStack>
    </Center>
    </Card>
    </Layout>
  );
}
