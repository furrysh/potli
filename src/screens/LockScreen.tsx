import {useState} from 'react';
import {VStack} from '@astryxdesign/core/VStack';
import {Heading} from '@astryxdesign/core/Heading';
import {Text} from '@astryxdesign/core/Text';
import {Button} from '@astryxdesign/core/Button';
import {Icon} from '@astryxdesign/core/Icon';
import {Banner} from '@astryxdesign/core/Banner';
import {Badge} from '@astryxdesign/core/Badge';
import {FingerPrintIcon} from '@heroicons/react/24/outline';
import {PasswordInput} from '../components/PasswordInput';
import {LockFrame} from '../components/LockFrame';
import {attemptState, MAX_PASSWORD_TRIES} from '../logic/attempts';
import {useVault} from '../app/vault';

const PASSKEY_PROBLEM: Record<string, string> = {
  cancelled: 'Fingerprint was cancelled. Try again, or use your password.',
  unsupported: 'This phone cannot use fingerprint unlock for Potli. Use your password.',
  'no-prf': 'This phone cannot use fingerprint unlock for Potli. Use your password.',
  failed: 'Fingerprint unlock did not work this time. Try again, or use your password.',
};

/**
 * Fingerprint or face is the main way in (review F3: passkey with PRF, key held
 * by the phone's security chip). The password is the fallback; 3 wrong
 * passwords erase Potli from this phone. Fingerprint failures never count.
 */
export function LockScreen() {
  const v = useVault();
  const [usePassword, setUsePassword] = useState(!v.hasPasskey);
  const [password, setPassword] = useState('');
  const [isChecking, setChecking] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const wrong = v.wrongPasswords;
  const state = attemptState(wrong);

  const tryPassword = async () => {
    if (!password.trim() || isChecking) return;
    setChecking(true);
    setProblem(null);
    const r = await v.unlockWithPassword(password);
    setPassword('');
    if (!r.ok) setChecking(false);
  };

  const tryFingerprint = async () => {
    setChecking(true);
    setProblem(null);
    const r = await v.unlockWithPasskey();
    if (!r.ok) {
      setChecking(false);
      if ('passkey' in r) {
        setProblem(PASSKEY_PROBLEM[r.passkey]);
        setUsePassword(true);
      }
    }
  };

  return (
    <LockFrame>
      <img src="brand/potli-mark-dark.svg" alt="Potli" width={150} height={150} />
      <VStack gap={1} hAlign="center">
        <Heading level={1} justify="center">
          Hello{v.memberName ? `, ${v.memberName}` : ''}
        </Heading>
        <Text color="secondary" justify="center">
          Potli is locked.
        </Text>
      </VStack>
      <VStack gap={3} width="100%">
        {v.hasPasskey && (
          <Button
            label="Unlock with fingerprint"
            variant="primary"
            size="lg"
            width="100%"
            isLoading={isChecking && !usePassword}
            icon={<Icon icon={FingerPrintIcon} />}
            onClick={tryFingerprint}
          />
        )}
        {problem && <Banner status="info" title={problem} />}
        {usePassword ? (
          <VStack gap={3}>
            <PasswordInput label="Your password" description="The words you chose when you set up Potli." value={password} onChange={setPassword} onEnter={tryPassword} hasAutoFocus={!v.hasPasskey} />
            {state === 'warn' && <Banner status="warning" title="That password did not work." description={`${MAX_PASSWORD_TRIES - wrong} tries left.`} />}
            {state === 'last' && (
              <Banner status="error" title="One more wrong password erases Potli from this phone." description={v.hasPasskey ? 'If you are not sure, use your fingerprint instead.' : 'If you are not sure, stop and ask a family member.'} />
            )}
            <Button label={isChecking ? 'Checking…' : 'Unlock'} variant={v.hasPasskey ? 'secondary' : 'primary'} size="lg" width="100%" isLoading={isChecking} onClick={tryPassword} />
          </VStack>
        ) : (
          <Button label="Use my password instead" variant="ghost" size="lg" width="100%" onClick={() => setUsePassword(true)} />
        )}
      </VStack>
      <Text type="supporting" color="secondary" justify="center">
        After {MAX_PASSWORD_TRIES} wrong passwords, Potli erases itself from this phone.
      </Text>
      <Badge variant="yellow" label="Test version: use made-up data only" />
    </LockFrame>
  );
}

export function ErasedScreen() {
  const v = useVault();
  return (
    <LockFrame gap={5}>
      <img src="brand/potli-mark-dark.svg" alt="" width={120} height={120} />
      <Heading level={1} justify="center">
        Potli was erased from this phone
      </Heading>
      <Text justify="center">The password was wrong {MAX_PASSWORD_TRIES} times, so Potli removed everything it kept on this phone.</Text>
      <Text color="secondary" justify="center">
        When family sharing is ready, another family member can add this phone again and everything comes back from the family copy.
      </Text>
      <Button label="Start again" variant="secondary" size="lg" width="100%" onClick={() => void v.erase()} />
    </LockFrame>
  );
}
