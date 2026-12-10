import {useCallback, useEffect, useState} from 'react';
import {QrScanner} from '../components/QrScanner';
import {FamilyPhotoInput} from '../components/FamilyPhotoInput';
import {HStack} from '@astryxdesign/core/HStack';
import {goToGoogle, takeArrival, type GoogleAccess} from '../google/auth';
import {googleReady} from '../google/config';
import {Drive, familyRemote, type DriveFiles} from '../google/drive';
import {hasJoinRequest, readInviteCode, sendJoinRequest, SHOW_WORDS, wordsFor, type Invite} from '../sync/invite';
import type {Remote} from '../sync/remote';
import type {FamilyFile} from '../sync/engine';
import type {PendingJoin} from '../vault/vault';
import type {DeviceEntry} from '../logic/types';
import {DRIVE_FILES_KEY, rememberGoogle} from '../app/sync';
import {deviceModel, phoneName} from '../app/deviceModel';
import {WaitSteps} from '../components/WaitSteps';
import {VStack} from '@astryxdesign/core/VStack';
import {Heading} from '@astryxdesign/core/Heading';
import {Text} from '@astryxdesign/core/Text';
import {Button} from '@astryxdesign/core/Button';
import {Icon} from '@astryxdesign/core/Icon';
import {Banner} from '@astryxdesign/core/Banner';
import {Badge} from '@astryxdesign/core/Badge';
import {TextInput} from '@astryxdesign/core/TextInput';
import {Card} from '@astryxdesign/core/Card';
import {Avatar} from '@astryxdesign/core/Avatar';
import {UserGroupIcon, PlusCircleIcon, QrCodeIcon, PencilSquareIcon, ArrowRightIcon, FingerPrintIcon} from '@heroicons/react/24/outline';
import {SetupFrame} from '../components/SetupFrame';
import {KindChip} from '../components/itemMeta';
import {PasswordInput} from '../components/PasswordInput';
import {BrandMark, LockFrame} from '../components/LockFrame';
import {passwordProblem} from '../crypto/password';
import {passkeysAvailable} from '../crypto/passkey';
import {useVault} from '../app/vault';
import {InstallSteps, useNeedsInstall} from '../components/InstallSteps';
import {isInstalled, platform} from '../app/install';

type Step = 'welcome' | 'join' | 'join-password' | 'you' | 'password' | 'fingerprint';

/** A code that arrived through the QR link (…#join=potli:1:…). Read once, then removed from the address bar. */
function codeFromLink(): string {
  const m = /^#join=(.+)$/.exec(location.hash);
  if (!m) return '';
  history.replaceState(null, '', location.pathname + location.search);
  try {
    return decodeURIComponent(m[1]);
  } catch {
    return '';
  }
}

/**
 * First time on a phone. Plain words, one question per screen (plan: built
 * for parents first). Nothing is saved until the password step is done.
 */
export function Setup() {
  const v = useVault();
  const [linkCode] = useState(codeFromLink);
  const [step, setStep] = useState<Step>(linkCode ? 'join' : 'welcome');
  const needsInstall = useNeedsInstall();
  // iPhone: a camera scan opens Safari, whose storage the Home Screen app cannot see.
  const iphoneInSafari = platform() === 'iphone' && !isInstalled();
  const [copied, setCopied] = useState(false);
  const [code, setCode] = useState(linkCode);
  const [join, setJoin] = useState<{pending: PendingJoin; invite: Invite; remote: Remote; files: DriveFiles; access: GoogleAccess} | null>(null);
  const [approved, setApproved] = useState<{log: DeviceEntry[]; sealedFamilyKey: string} | null>(null);
  const [name, setName] = useState('');
  const [relation, setRelation] = useState('');
  const [deviceName, setDeviceName] = useState('');
  // The phone's model where the browser tells it, so the family can tell phones apart.
  const [model, setModel] = useState('phone');
  useEffect(() => void deviceModel().then(setModel), []);
  // The phone's name, filled in as "Rashmi's iPhone" until the person changes it (Kshitij, 10 Dec: wanted back).
  const [isPhoneNamed, setPhoneNamed] = useState(false);
  const phone = isPhoneNamed ? deviceName : phoneName(name, model);
  const phoneInput = (
    <TextInput
      label="Name of this phone"
      description="So the family can tell your phones apart. Change it if you like."
      value={phone}
      onChange={v => {
        setPhoneNamed(true);
        setDeviceName(v);
      }}
      size="lg"
    />
  );
  const [pw, setPw] = useState('');
  const [isBusy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const pwProblem = pw ? passwordProblem(pw) : null;

  const invite = readInviteCode(code);
  const [isScanning, setScanning] = useState(false);
  const [familyName, setFamilyName] = useState('');
  const [familyPhoto, setFamilyPhoto] = useState<string | undefined>(undefined);
  const isInvite = useCallback((t: string) => !!readInviteCode(t), []);
  const scanned = useCallback((t: string) => {
    setCode(t);
    setScanning(false);
  }, []);

  const checkInvite = (inv: Invite | null): string | null => {
    if (!inv || inv.files.length < 1 || inv.files.length > 2) return 'That code does not look right. Ask for a new one.';
    if (Date.now() > inv.expires) return 'That code ran out. On the family phone, open Add a phone again for a new code, then scan it.';
    if (!googleReady()) return 'Google sign-in for Potli is not set up yet.';
    return null;
  };

  // Goes to Google in this window; Potli comes back here and carries on (below).
  const startJoin = () => {
    setProblem(null);
    const bad = checkInvite(invite);
    if (bad) return setProblem(bad);
    setBusy(true);
    goToGoogle({kind: 'join', code: code.trim(), name: name.trim(), deviceName: phone.trim()}, invite!.files);
  };

  const continueJoin = async (inv: Invite, access: GoogleAccess, who: string, phone: string) => {
    setBusy(true);
    try {
      if (!access.picked.includes(inv.files[0])) return setProblem('Please select the Potli file in the Google window, then press Select.');
      // The documents file came in the same code: picked together, so documents work at once.
      const docs = inv.files.slice(1).filter(id => access.picked.includes(id));
      const files: DriveFiles = {folder: '', main: inv.files[0], ...(docs.length ? {docs} : {})};
      const remote = familyRemote(new Drive(access.token), files)!;
      const pending = v.vault!.prepareJoin({memberName: who, deviceName: phone || phoneName(who, await deviceModel())});
      await sendJoinRequest(remote, inv, pending.request);
      setJoin({pending, invite: inv, remote, files, access});
      setStep('join-password');
    } catch {
      setProblem('Could not reach the family copy in Google Drive. Check the internet and try again.');
    } finally {
      setBusy(false);
    }
  };

  // Back from Google sign-in for joining: fill the form in again and carry on.
  useEffect(() => {
    const a = takeArrival('join');
    if (!a || a.purpose.kind !== 'join') return;
    const {code: c, name: who, deviceName: phone} = a.purpose;
    setStep('join');
    setCode(c);
    setName(who);
    setDeviceName(phone);
    const inv = readInviteCode(c);
    if ('failed' in a.result) {
      const iphone = platform() === 'iphone' ? ' On iPhone, first do the setting below.' : '';
      return setProblem(a.result.failed === 'cancelled' ? `Google sign-in was closed. Try again.${iphone}` : `Google sign-in did not work. Try again.${iphone}`);
    }
    const bad = checkInvite(inv);
    if (bad) return setProblem(bad);
    void continueJoin(inv!, a.result, who, phone);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [slowApproval, setSlowApproval] = useState(false);
  // The code ran out before the family phone allowed this one: say so, and scan a new one.
  const [ranOut, setRanOut] = useState(false);
  const scanNewCode = () => {
    setRanOut(false);
    setSlowApproval(false);
    setJoin(null);
    setCode('');
    setProblem(null);
    setStep('join');
    setScanning(true);
  };
  // Waits for the family phone to approve this one.
  useEffect(() => {
    if (step !== 'join-password' || !join || approved) return;
    let alive = true;
    const tick = async () => {
      try {
        if (Date.now() > join.invite.expires) {
          clearInterval(t);
          if (alive) setRanOut(true);
          return;
        }
        const text = await join.remote.read('family');
        const fam = text ? (JSON.parse(text) as FamilyFile) : null;
        const sealed = fam?.sealedKeys[join.pending.request.deviceId];
        if (alive && fam && sealed && fam.deviceLog.some(e => e.deviceId === join.pending.request.deviceId)) {
          setApproved({log: fam.deviceLog, sealedFamilyKey: sealed});
          return;
        }
        // Another phone writing at the same moment can knock the request out: send it again.
        if (alive && !(await hasJoinRequest(join.remote, join.pending.request.deviceId))) await sendJoinRequest(join.remote, join.invite, join.pending.request);
      } catch {
        /* try again on the next tick */
      }
    };
    const t = setInterval(tick, 2500);
    const slow = setTimeout(() => alive && setSlowApproval(true), 60_000);
    return () => {
      alive = false;
      clearInterval(t);
      clearTimeout(slow);
    };
  }, [step, join, approved]);

  // The password can be typed while the family phone allows this one; finishing waits for both.
  const [wantsFinish, setWantsFinish] = useState(false);
  const pwReady = !!pw && !passwordProblem(pw);


  const finishJoin = async () => {
    if (!join || passwordProblem(pw)) return;
    if (!approved) return setWantsFinish(true);
    setBusy(true);
    try {
      await v.completeJoin(join.pending, {...approved, password: pw, approver: join.invite.approver});
      await v.vault!.saveSetting(DRIVE_FILES_KEY, join.files);
      rememberGoogle(join.access);
      setPw('');
      setStep('fingerprint');
    } catch {
      setProblem('Could not finish joining. Ask the family member to add this phone again.');
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (wantsFinish && approved && pwReady && !isBusy) void finishJoin();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wantsFinish, approved]);

  const create = async () => {
    if (passwordProblem(pw)) return;
    setBusy(true);
    try {
      await v.createFamily({name, relation, deviceName: phone.trim() || phoneName(name, model), password: pw, family: {name: familyName, photo: familyPhoto}});
      setPw('');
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

  const pwHint = (
    <Banner
      status="info"
      icon={<Icon icon={PencilSquareIcon} />}
      title="Pick four simple words with spaces"
      description="Like mango rain blue table. Write them on paper and keep it somewhere safe at home."
    />
  );

  if (step === 'welcome')
    return (
      <LockFrame gap={5}>
        <BrandMark size={120} alt="Potli" />
        <VStack gap={2} hAlign="center">
          <Heading level={1} justify="center">
            Welcome to Potli
          </Heading>
          <Text color="secondary" justify="center">
            Your family's PINs, passwords and important papers, locked on this phone. Works without internet.
          </Text>
        </VStack>
        {needsInstall && (
          <Card padding={4} width="100%">
            <InstallSteps level={2} />
          </Card>
        )}
        <VStack gap={3} width="100%">
          <Button label="Start a new family Potli" variant={needsInstall ? 'secondary' : 'primary'} size="lg" width="100%" icon={<Icon icon={PlusCircleIcon} />} onClick={() => setStep('you')} />
          <Button label="Join my family's Potli" variant="secondary" size="lg" width="100%" icon={<Icon icon={UserGroupIcon} />} onClick={() => setStep('join')} />
        </VStack>
        <Badge variant="warning" label="Test version: use made-up data only" />
      </LockFrame>
    );

  if (step === 'join') {
    const isSafariLink = !!linkCode && iphoneInSafari;
    return (
      <SetupFrame
        title="Join your family's Potli"
        step={[1, 3]}
        stepNote="Scan the code, then Google"
        onBack={() => setStep('welcome')}
        footer={
          !isSafariLink && (
            <>
              <Button label="Continue with Google" variant="primary" size="lg" width="100%" isLoading={isBusy} isDisabled={!name.trim() || !invite} onClick={startJoin} />
              <Text color="secondary" justify="center">
                {invite && invite.files.length > 1 ? 'Google shows the Potli files: tick each one, then press Select.' : 'Google asks you to sign in, then shows the Potli file: tick it and press Select. Potli comes back here by itself.'}
              </Text>
            </>
          )
        }
      >
        {isSafariLink ? (
          <Card padding={4}>
            <VStack gap={4}>
              <InstallSteps level={2} />
              <Text>Then copy the invite code and paste it in Potli on your Home Screen. The code works for an hour.</Text>
              <Button label={copied ? 'Copied' : 'Copy the invite code'} variant="primary" size="lg" width="100%" onClick={() => void navigator.clipboard?.writeText(linkCode).then(() => setCopied(true))} />
            </VStack>
          </Card>
        ) : (
          <>
            {!invite && (
              <Card padding={4}>
                <VStack gap={4}>
                  <Text>On a family member's phone, open Family and phones, then tap Add a phone. Then scan the code they show you.</Text>
                  {!linkCode &&
                    (isScanning ? (
                      <QrScanner accept={isInvite} onCode={scanned} onClose={() => setScanning(false)} />
                    ) : (
                      <Button label="Scan the code" variant="secondary" size="lg" width="100%" icon={<Icon icon={QrCodeIcon} />} onClick={() => setScanning(true)} />
                    ))}
                  {!linkCode && !isScanning && <TextInput label="Or paste the code" description="If you can't scan, they can tap “Copy the code instead” and send it to you." value={code} onChange={setCode} size="lg" />}
                </VStack>
              </Card>
            )}
            {invite && (
              <Card padding={4}>
                <VStack gap={3}>
                  <HStack gap={3} vAlign="center">
                    <Avatar name={invite.family || 'Family'} size={64} tooltip={false} />
                    <VStack gap={0}>
                      <Text color="secondary">{invite.family ? 'Invite to join' : 'Invite code received'}</Text>
                      {invite.family && <Heading level={2}>{invite.family}</Heading>}
                    </VStack>
                  </HStack>
                  {invite.family && <Text>Check this is your family. Its photo appears once you are in.</Text>}
                  {!linkCode && <Button label="Use a different code" size="lg" width="100%" onClick={() => setCode('')} />}
                </VStack>
              </Card>
            )}
            <TextInput label="Your name" description="As the family calls you." value={name} onChange={setName} size="lg" />
            {phoneInput}
            {invite && platform() === 'iphone' && <IphonePickerSetting />}
            {problem && <Banner status="error" title={problem} />}
          </>
        )}
      </SetupFrame>
    );
  }

  if (step === 'join-password')
    return (
      <SetupFrame
        title="Choose your password"
        step={[2, 3]}
        stepNote="Your lock password"
        footer={
          <Button
            label={isBusy ? 'Locking Potli…' : wantsFinish && !approved ? 'Waiting for the family phone…' : 'Next'}
            variant="primary"
            size="lg"
            width="100%"
            isLoading={isBusy || (wantsFinish && !approved)}
            isDisabled={!pw || !!pwProblem}
            onClick={finishJoin}
          />
        }
      >
        {ranOut && !approved ? (
          <VStack gap={3}>
            <Banner
              status="warning"
              title="The code ran out before the family phone allowed this one"
              description="On the family phone, open Add a phone again to show a new code. Then tap the button below and scan it."
            />
            <Button label="Scan the new code" variant="primary" size="lg" width="100%" icon={<Icon icon={QrCodeIcon} />} onClick={scanNewCode} />
          </VStack>
        ) : (
        <WaitSteps
          at={approved ? 3 : 1}
          steps={[
            {label: 'Request sent to the family phone'},
            {
              label: 'Family phone presses Allow',
              note: slowApproval ? 'Still waiting? Check the family phone still shows the code, then tap Allow there.' : 'This moves on by itself. Choose your password meanwhile.',
            },
            {label: 'This phone joins the family'},
          ]}
        />
        )}
        {SHOW_WORDS && join && !approved && (
          <HStack gap={2} wrap="wrap" hAlign="center">
            {wordsFor(join.invite, join.pending.request).map((w, i) => (
              <Badge key={i} variant="blue" label={`${i + 1}. ${w}`} />
            ))}
          </HStack>
        )}
        <PasswordInput isAlwaysShown label="Your password" description="Four simple words with spaces, written on paper." value={pw} onChange={setPw} hasAutoFocus />
        {pwProblem && <Banner status="warning" title={pwProblem} />}
        {problem && <Banner status="error" title={problem} />}
      </SetupFrame>
    );

  if (step === 'you')
    return (
      <SetupFrame
        title="About you"
        onBack={() => setStep('welcome')}
        step={[1, 3]}
        stepNote="About you and family"
        footer={<Button label="Next" variant="primary" size="lg" width="100%" endContent={<Icon icon={ArrowRightIcon} />} isDisabled={!name.trim()} onClick={() => setStep('password')} />}
      >
        <TextInput label="Your name" description="As the family calls you, for example Mom or Rohan." value={name} onChange={setName} size="lg" hasAutoFocus />
        {phoneInput}
        <TextInput label="You are the family's…" value={relation} onChange={setRelation} size="lg" isOptional />
        <Card padding={4}>
          <VStack gap={4}>
            <Heading level={2}>Your family</Heading>
            <TextInput label="Family name" description="Shown on every family phone, and on a new phone before it joins." value={familyName} onChange={setFamilyName} size="lg" isOptional />
            <FamilyPhotoInput name={familyName} photo={familyPhoto} onChange={setFamilyPhoto} />
          </VStack>
        </Card>
      </SetupFrame>
    );

  if (step === 'password')
    return (
      <SetupFrame
        title="Choose your password"
        onBack={() => setStep('you')}
        isBackDisabled={isBusy}
        step={[2, 3]}
        stepNote="Your lock password"
        footer={
          <Button
            label={isBusy ? 'Locking Potli…' : 'Next'}
            variant="primary"
            size="lg"
            width="100%"
            endContent={<Icon icon={ArrowRightIcon} />}
            isLoading={isBusy}
            isDisabled={!pw || !!pwProblem}
            onClick={create}
          />
        }
      >
        {pwHint}
        <PasswordInput isAlwaysShown label="Your password" description="At least four words." value={pw} onChange={setPw} hasAutoFocus />
        {pwProblem && <Banner status="warning" title={pwProblem} />}
        {problem && <Banner status="error" title={problem} />}
      </SetupFrame>
    );

  return (
    <SetupFrame
      title="Fingerprint unlock"
      step={[3, 3]}
      stepNote="Almost done"
      footer={
        <>
          {passkeysAvailable() && <Button label="Turn on fingerprint unlock" variant="primary" size="lg" width="100%" icon={<Icon icon={FingerPrintIcon} />} isLoading={isBusy} onClick={addFingerprint} />}
          <Button label="Not now, use my password" variant="ghost" size="lg" width="100%" isDisabled={isBusy} onClick={v.enter} />
        </>
      }
    >
      <VStack gap={4} hAlign="center">
        <KindChip icon={FingerPrintIcon} tone="pink" size={56} />
        <Heading level={2} justify="center">
          Open Potli with your fingerprint
        </Heading>
        <Text justify="center">The safest and easiest way in. Your phone keeps the key behind your fingerprint or face, so nobody can guess their way in.</Text>
      </VStack>
      {problem && <Banner status="info" title={problem} />}
    </SetupFrame>
  );
}

/**
 * Google's file picker needs cookies from Google inside Potli's page, which an
 * iPhone blocks by default (Safari "Prevent Cross-Site Tracking"). Without them
 * the picker stops and asks to allow cookies (Kshitij's mother, 10 Dec). The
 * picker is used once, when joining; syncing afterwards does not need it.
 */
function IphonePickerSetting() {
  return (
    <Card padding={4}>
      <VStack gap={3}>
        <Heading level={2}>On iPhone: one setting first</Heading>
        <Text>Google needs it to show the family file. It is needed for joining only.</Text>
        <Text>1. Open the Settings app.</Text>
        <Text>2. Tap Apps, then Safari. (On older iPhones, tap Safari.)</Text>
        <Text>3. Turn off “Prevent Cross-Site Tracking”, and make sure “Block All Cookies” is off.</Text>
        <Text>4. Come back here and press Continue with Google.</Text>
        <Text color="secondary">Once Potli opens, you can turn “Prevent Cross-Site Tracking” on again.</Text>
      </VStack>
    </Card>
  );
}
