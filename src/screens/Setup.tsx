import {useState} from 'react';
import {VStack} from '@astryxdesign/core/VStack';
import {Heading} from '@astryxdesign/core/Heading';
import {Text} from '@astryxdesign/core/Text';
import {Button} from '@astryxdesign/core/Button';
import {Icon} from '@astryxdesign/core/Icon';
import {Banner} from '@astryxdesign/core/Banner';
import {Badge} from '@astryxdesign/core/Badge';
import {TextInput} from '@astryxdesign/core/TextInput';
import {ProgressBar} from '@astryxdesign/core/ProgressBar';
import {UserGroupIcon, HomeIcon} from '@heroicons/react/24/outline';
import {PasswordInput} from '../components/PasswordInput';
import {LockFrame} from '../components/LockFrame';
import {passwordProblem, cleanPassword} from '../crypto/password';
import {passkeysAvailable} from '../crypto/passkey';
import {useVault} from '../app/vault';

type Step = 'welcome' | 'join' | 'you' | 'password' | 'fingerprint';

/**
 * First time on a phone. Plain words, one question per screen (plan: built
 * for parents first). Nothing is saved until the password step is done.
 */
export function Setup() {
  const v = useVault();
  const [step, setStep] = useState<Step>('welcome');
  const [name, setName] = useState('');
  const [relation, setRelation] = useState('');
  const [deviceName, setDeviceName] = useState('');
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [isBusy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const pwProblem = pw ? passwordProblem(pw) : null;
  const pwMismatch = pw2 !== '' && cleanPassword(pw) !== cleanPassword(pw2);

  const create = async () => {
    if (passwordProblem(pw) || cleanPassword(pw) !== cleanPassword(pw2)) return;
    setBusy(true);
    try {
      await v.createFamily({name, relation, deviceName: deviceName.trim() || `${name.trim()}'s phone`, password: pw});
      setPw('');
      setPw2('');
      setStep('fingerprint');
    } catch {
      setProblem('Potli could not set up on this phone. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const addFingerprint = async () => {
    if (!v.session || !v.vault) return;
    setBusy(true);
    setProblem(null);
    const r = await v.session.addPasskey(v.vault, name.trim());
    setBusy(false);
    if (r.ok) {
      await v.refresh();
      v.enter();
    } else if (r.reason === 'cancelled') {
      setProblem('Fingerprint was cancelled. You can try again, or skip for now.');
    } else {
      setProblem('This phone or browser cannot use fingerprint unlock for Potli. You will use your password instead. You can try again later in Settings.');
    }
  };

  if (step === 'welcome')
    return (
      <LockFrame>
        <img src="brand/potli-mark-dark.svg" alt="Potli" width={150} height={150} />
        <VStack gap={2} hAlign="center">
          <Heading level={1} justify="center">
            Welcome to Potli
          </Heading>
          <Text color="secondary" justify="center">
            Your family's PINs, passwords and important papers, locked on this phone.
          </Text>
        </VStack>
        <VStack gap={3} width="100%">
          <Button label="Start a new family Potli" variant="primary" size="lg" width="100%" icon={<Icon icon={HomeIcon} />} onClick={() => setStep('you')} />
          <Button label="Join my family's Potli" variant="secondary" size="lg" width="100%" icon={<Icon icon={UserGroupIcon} />} onClick={() => setStep('join')} />
        </VStack>
        <Badge variant="yellow" label="Test version: use made-up data only" />
      </LockFrame>
    );

  if (step === 'join')
    return (
      <LockFrame>
        <Heading level={1} justify="center">
          Joining a family
        </Heading>
        <Text justify="center">
          Soon a family member will add this phone by showing a code on their phone. That part is being built now.
        </Text>
        <Button label="Back" variant="secondary" size="lg" width="100%" onClick={() => setStep('welcome')} />
      </LockFrame>
    );

  if (step === 'you')
    return (
      <LockFrame gap={5}>
        <ProgressBar label="Step 1 of 3" value={1} max={3} />
        <Heading level={1} justify="center">
          About you
        </Heading>
        <VStack gap={4} width="100%">
          <TextInput label="Your name" description="As the family calls you, for example Mom or Rohan." value={name} onChange={setName} size="lg" hasAutoFocus />
          <TextInput label="You are the family's…" placeholder="Mother" value={relation} onChange={setRelation} size="lg" isOptional />
          <TextInput label="Name of this phone" placeholder={name.trim() ? `${name.trim()}'s phone` : 'Mom’s phone'} value={deviceName} onChange={setDeviceName} size="lg" isOptional />
        </VStack>
        <VStack gap={3} width="100%">
          <Button label="Next" variant="primary" size="lg" width="100%" isDisabled={!name.trim()} onClick={() => setStep('password')} />
          <Button label="Back" variant="ghost" size="lg" width="100%" onClick={() => setStep('welcome')} />
        </VStack>
      </LockFrame>
    );

  if (step === 'password')
    return (
      <LockFrame gap={5}>
        <ProgressBar label="Step 2 of 3" value={2} max={3} />
        <Heading level={1} justify="center">
          Choose your password
        </Heading>
        <Text color="secondary" justify="center">
          Four simple words with spaces are easy to remember and hard to guess. Write them on paper and keep it somewhere safe at home.
        </Text>
        <VStack gap={4} width="100%">
          <PasswordInput label="Your password" description="At least four words." value={pw} onChange={setPw} hasAutoFocus />
          {pwProblem && <Banner status="warning" title={pwProblem} />}
          <PasswordInput label="Type it again" value={pw2} onChange={setPw2} onEnter={create} />
          {pwMismatch && <Banner status="warning" title="The two passwords are not the same yet." />}
          {problem && <Banner status="error" title={problem} />}
        </VStack>
        <VStack gap={3} width="100%">
          <Button
            label={isBusy ? 'Locking Potli…' : 'Next'}
            variant="primary"
            size="lg"
            width="100%"
            isLoading={isBusy}
            isDisabled={!pw || !!pwProblem || !pw2 || pwMismatch}
            onClick={create}
          />
          <Button label="Back" variant="ghost" size="lg" width="100%" isDisabled={isBusy} onClick={() => setStep('you')} />
        </VStack>
      </LockFrame>
    );

  return (
    <LockFrame gap={5}>
      <ProgressBar label="Step 3 of 3" value={3} max={3} />
      <img src="brand/potli-mark-dark.svg" alt="" width={120} height={120} />
      <Heading level={1} justify="center">
        Open Potli with your fingerprint
      </Heading>
      <Text justify="center">The safest way in. Your phone keeps the key behind your fingerprint or face, so nobody can guess their way in.</Text>
      {problem && <Banner status="info" title={problem} />}
      <VStack gap={3} width="100%">
        {passkeysAvailable() && <Button label="Turn on fingerprint unlock" variant="primary" size="lg" width="100%" isLoading={isBusy} onClick={addFingerprint} />}
        <Button label="Not now, use my password" variant="ghost" size="lg" width="100%" isDisabled={isBusy} onClick={v.enter} />
      </VStack>
    </LockFrame>
  );
}
