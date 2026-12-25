import {lazy, Suspense, useCallback, useEffect, useState} from 'react';
import {Splash} from './Splash';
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
import {connectWhenPotliOpens, DRIVE_FILES_KEY, rememberGoogle} from '../app/sync';
import {deviceModel, phoneName} from '../app/deviceModel';
import {WaitSteps} from '../components/WaitSteps';
import {GooglePickPicture} from '../components/GooglePickPicture';
import {VStack} from '@astryxdesign/core/VStack';
import {Heading} from '@astryxdesign/core/Heading';
import {Text} from '@astryxdesign/core/Text';
import {Link} from '@astryxdesign/core/Link';
import {Button} from '@astryxdesign/core/Button';
import {Icon} from '@astryxdesign/core/Icon';
import {Banner} from '@astryxdesign/core/Banner';
import {Badge} from '@astryxdesign/core/Badge';
import {TextInput} from '@astryxdesign/core/TextInput';
import {Card} from '@astryxdesign/core/Card';
import {Divider} from '@astryxdesign/core/Divider';
import {Avatar} from '@astryxdesign/core/Avatar';
import {Grid} from '@astryxdesign/core/Grid';
import {ClickableCard} from '@astryxdesign/core/ClickableCard';
import {NavIcon} from '@astryxdesign/core/NavIcon';
import {StackItem} from '@astryxdesign/core/Stack';
import {UserGroupIcon, PlusCircleIcon, QrCodeIcon, PencilSquareIcon, ArrowRightIcon, FingerPrintIcon, ArrowLeftIcon, KeyIcon, CloudArrowUpIcon, ArrowPathIcon, ChevronRightIcon} from '@heroicons/react/24/outline';
import {SetupFrame} from '../components/SetupFrame';
import {KindChip} from '../components/KindChip';
import {PasswordInput} from '../components/PasswordInput';
import {BrandMark, LockFrame} from '../components/LockFrame';
import {passwordProblem, suggestPassword} from '../crypto/password';
import {passkeysAvailable} from '../crypto/passkey';
import {useVault} from '../app/vault';
import {useLook} from '../app/look';
import {InstallSteps, useNeedsInstall} from '../components/InstallSteps';
import {isInstalled, platform} from '../app/install';
import {AgreeTerms, useAgreed} from '../components/AgreeTerms';
import {language, t} from '../i18n';
import {PhoneLanguageChooser} from '../components/LanguagePicker';
import {familyLabel, otherFamilies} from '../components/FamilySwitch';


// The heir's view shows the family's entries, so it comes in its own file (see Unlocked.tsx).
const Recover = lazy(() => import('./Recover').then(m => ({default: m.Recover})));

type Step = 'welcome' | 'join' | 'join-password' | 'you' | 'password' | 'fingerprint' | 'safecopy' | 'recover';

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
  // Nobody installs or starts Potli before ticking that they agree to its terms (Kshitij, 20 Dec 2026).
  const [agreed, setAgreed] = useAgreed();
  // iPhone: a camera scan opens Safari, whose storage the Home Screen app cannot see.
  const iphoneInSafari = platform() === 'iphone' && !isInstalled();
  // Logos are drawn in black ink: on a dark screen use the version made for dark backgrounds.
  const {isDark} = useLook();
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
      label={t('Name of this phone')}
      description={t('So the family can tell your phones apart. Change it if you like.')}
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
    if (!inv || inv.files.length < 1 || inv.files.length > 2) return t('That code does not look right. Ask for a new one.');
    if (Date.now() > inv.expires) return t('That code ran out. On the family phone, open Add a phone again for a new code, then scan it.');
    if (!googleReady()) return t('Google sign-in for Potli is not set up yet.');
    return null;
  };

  // Goes to Google in this window; Potli comes back here and carries on (below).
  const startJoin = () => {
    setProblem(null);
    const bad = checkInvite(invite);
    if (bad) return setProblem(bad);
    setBusy(true);
    // The invite says which Gmail the family added for this phone: Google opens on it (Kshitij, 21 Dec).
    goToGoogle({kind: 'join', code: code.trim(), name: name.trim(), deviceName: phone.trim()}, invite!.files, false, invite!.email);
  };

  const continueJoin = async (inv: Invite, access: GoogleAccess, who: string, phone: string) => {
    setBusy(true);
    try {
      if (!access.picked.includes(inv.files[0])) {
        // Signed in to another Google account than the one the family added: say which one to use.
        const signedIn = inv.email ? ((await new Drive(access.token).whoAmI().catch(() => '')) || '').toLowerCase() : '';
        if (inv.email && signedIn && signedIn !== inv.email) return setProblem(t('You signed in to Google as {signedIn}, but the family added {email} for this phone. Tap Continue with Google again and choose {email}.', {signedIn, email: inv.email}));
        return setProblem(t('Please select the Potli file in the Google window, then press Select.'));
      }
      // The documents file came in the same code: picked together, so documents work at once.
      const docs = inv.files.slice(1).filter(id => access.picked.includes(id));
      const files: DriveFiles = {folder: '', main: inv.files[0], ...(docs.length ? {docs} : {})};
      const remote = familyRemote(new Drive(access.token), files)!;
      const pending = v.vault!.prepareJoin({memberName: who, deviceName: phone || phoneName(who, await deviceModel())});
      await sendJoinRequest(remote, inv, pending.request);
      setJoin({pending, invite: inv, remote, files, access});
      setStep('join-password');
    } catch {
      setProblem(t('Could not reach the family copy in Google Drive. Check the internet and try again.'));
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
      return setProblem(a.result.failed === 'cancelled' ? t('Google sign-in was closed before it finished. Try again.') : t('Google sign-in did not work. Try again.'));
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
      setProblem(t('Could not finish joining. Ask the family member to add this phone again.'));
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (wantsFinish && approved && pwReady && !isBusy) void finishJoin();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wantsFinish, approved]);

  // A new family (not a phone joining one) ends with the offer of a safe copy in Google Drive.
  const [isNewFamily, setNewFamily] = useState(false);
  const offersCopy = isNewFamily && googleReady();
  const total = googleReady() ? 4 : 3;
  const finishSetup = () => (offersCopy ? setStep('safecopy') : v.enter());

  const create = async () => {
    if (passwordProblem(pw)) return;
    setBusy(true);
    try {
      await v.createFamily({name, relation, deviceName: phone.trim() || phoneName(name, model), password: pw, family: {name: familyName, photo: familyPhoto, ...(language() !== 'en' ? {language: language()} : {})}});
      setPw('');
      setNewFamily(true);
      setStep('fingerprint');
    } catch {
      setProblem(t('Potli could not set up on this phone. Please try again.'));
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
      finishSetup();
    } else if (r.reason === 'cancelled') {
      setProblem(t('Fingerprint was cancelled. You can try again, or skip for now.'));
    } else {
      setProblem(t('This phone or browser cannot use fingerprint unlock for Potli. You will use your password instead. You can try again later in Settings.'));
    }
  };

  // Potli chooses the four words, so nobody has to invent a password (Kshitij, 15 Dec).
  useEffect(() => {
    if ((step === 'password' || step === 'join-password') && !pw) setPw(suggestPassword());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);
  const pwHint = (
    <Banner
      status="info"
      icon={<Icon icon={PencilSquareIcon} />}
      title={t('Potli chose four words for your password')}
      description={t('Write them on paper and keep it somewhere safe at home. You can change them if you like.')}
    />
  );
  const otherWords = <Button label={t('Suggest other words')} size="lg" width="100%" icon={<Icon icon={ArrowPathIcon} />} onClick={() => setPw(suggestPassword())} />;

  if (step === 'recover')
    return (
      <Suspense fallback={<Splash />}>
        <Recover onBack={() => setStep('welcome')} />
      </Suspense>
    );

  if (step === 'welcome')
    return (
      // One page for every screen (Kshitij, 25 Dec): the Grid gives two columns once a
      // laptop has room for both (2 × 380 px), and one column on a phone, welcome first.
      <LockFrame gap={6} isWide hasLookSwitch>
        <Grid columns={{minWidth: 380, max: 2}} gap={8} align="center" width="100%">
          <VStack gap={5} hAlign="center">
            <BrandMark size={120} alt={t('Potli')} />
            <VStack gap={2} hAlign="center">
              <Heading level={1} justify="center">
                {t('Welcome to Potli')}
              </Heading>
              <Text color="secondary" justify="center">
                {t('Your family\'s important papers, locked on this phone. Works without internet.')}
              </Text>
            </VStack>
            <PhoneLanguageChooser />
            <Badge variant="warning" label={t('Test version: use made-up data only')} />
          </VStack>
          <VStack gap={4} width="100%">
            <AgreeTerms agreed={agreed} onChange={setAgreed} />
            {needsInstall && agreed && (
              <Card padding={4} width="100%">
                <InstallSteps level={2} />
              </Card>
            )}
            <VStack gap={3} width="100%">
              {/* Start and Join weigh the same, each with its own colour and picture: most older
                  members join a family someone else started (Kshitij, 25 Dec). Built like Home's
                  two big doors (UI-RULES 4), so neither is the screen's one primary button. */}
              <ClickableCard label={t('Start a new family Potli')} variant="pink" padding={5} width="100%" isDisabled={!agreed} onClick={() => setStep('you')}>
                <HStack gap={4} vAlign="center">
                  <NavIcon icon={<Icon icon={PlusCircleIcon} size="lg" />} />
                  <StackItem size="fill">
                    <VStack gap={1}>
                      <Heading level={2}>{t('Start a new family Potli')}</Heading>
                      <Text>{t('For the first person in your family to use Potli')}</Text>
                    </VStack>
                  </StackItem>
                  <Icon icon={ChevronRightIcon} color="secondary" />
                </HStack>
              </ClickableCard>
              <ClickableCard label={t('Join my family\'s Potli')} variant="yellow" padding={5} width="100%" isDisabled={!agreed} onClick={() => setStep('join')}>
                <HStack gap={4} vAlign="center">
                  <NavIcon icon={<Icon icon={UserGroupIcon} size="lg" />} />
                  <StackItem size="fill">
                    <VStack gap={1}>
                      <Heading level={2}>{t('Join my family\'s Potli')}</Heading>
                      <Text>{t('Someone in your family already uses Potli')}</Text>
                    </VStack>
                  </StackItem>
                  <Icon icon={ChevronRightIcon} color="secondary" />
                </HStack>
              </ClickableCard>
              {/* For someone who takes over with the family's recovery sheet (architecture plan). */}
              <Button label={t('Recover a family')} variant="ghost" size="lg" width="100%" icon={<Icon icon={KeyIcon} />} isDisabled={!agreed} onClick={() => setStep('recover')} />
              {/* Adding another family to this phone: a way back to the family already here. */}
              {otherFamilies(v.families).slice(0, 1).map(f => (
                <Button key={f.db} label={t('Back to {name}', {name: familyLabel(v.families, f)})} variant="ghost" size="lg" width="100%" icon={<Icon icon={ArrowLeftIcon} />} onClick={() => void v.cancelAnotherFamily()} />
              ))}
            </VStack>
          </VStack>
        </Grid>
        {/* Who runs Potli, on the first page anyone sees (Google Safe Browsing review, 16 Dec).
            What happens to the data is in the notice above the box. */}
        <Divider />
        <HStack gap={4} vAlign="center" hAlign="center" wrap="wrap">
          <Text color="secondary">{t('Made by')}</Text>
          <img src={isDark ? 'brand/furrysh-logo-on-dark.png' : 'brand/furrysh-logo.png'} alt={t('Furrysh')} width={120} />
          <Link href="https://furrysh.com" isStandalone hasUnderline>
            furrysh.com
          </Link>
        </HStack>
      </LockFrame>
    );

  if (step === 'join') {
    const isSafariLink = !!linkCode && iphoneInSafari;
    return (
      <SetupFrame
        title={t('Join your family\'s Potli')}
        step={[1, 3]}
        stepNote={t('Scan the code, then Google')}
        onBack={() => setStep('welcome')}
        footer={
          !isSafariLink && (
            <>
              <Button label={t('Continue with Google')} variant="primary" size="lg" width="100%" isLoading={isBusy} isDisabled={!agreed || !name.trim() || !invite} onClick={startJoin} />
              <Text color="secondary" justify="center">
                {t('Google asks you to sign in first.')}
              </Text>
            </>
          )
        }
      >
        {/* An invite link opens this page directly, past the first page and its box. */}
        {!agreed && <AgreeTerms agreed={agreed} onChange={setAgreed} />}
        {isSafariLink ? (
          agreed && (
          <Card padding={4}>
            <VStack gap={4}>
              <InstallSteps level={2} />
              <Text>{t('Then copy the invite code and paste it in Potli on your Home Screen. The code works for an hour.')}</Text>
              <Button label={copied ? t('Copied') : t('Copy the invite code')} variant="primary" size="lg" width="100%" onClick={() => void navigator.clipboard?.writeText(linkCode).then(() => setCopied(true))} />
            </VStack>
          </Card>
          )
        ) : (
          <>
            {!invite && (
              <Card padding={4}>
                <VStack gap={4}>
                  <Text>{t('On a family member\'s phone, open Family and phones, then tap Add a phone. Then scan the code they show you.')}</Text>
                  {!linkCode &&
                    (isScanning ? (
                      <QrScanner accept={isInvite} onCode={scanned} onClose={() => setScanning(false)} />
                    ) : (
                      <Button label={t('Scan the code')} variant="secondary" size="lg" width="100%" icon={<Icon icon={QrCodeIcon} />} onClick={() => setScanning(true)} />
                    ))}
                  {!linkCode && !isScanning && <TextInput label={t('Or paste the code')} description={t('If you can\'t scan, they can tap “Copy the code instead” and send it to you.')} value={code} onChange={setCode} size="lg" />}
                </VStack>
              </Card>
            )}
            {invite && (
              <Card padding={4}>
                <VStack gap={3}>
                  <HStack gap={3} vAlign="center">
                    <Avatar name={invite.family || 'Family'} size={64} tooltip={false} />
                    <VStack gap={0}>
                      <Text color="secondary">{invite.family ? t('Invite to join') : t('Invite code received')}</Text>
                      {invite.family && <Heading level={2}>{invite.family}</Heading>}
                    </VStack>
                  </HStack>
                  {invite.family && <Text>{t('Check this is your family. Its photo appears once you are in.')}</Text>}
                  {invite.email && <Text weight="semibold">{t('This phone signs in to Google with {email}.', {email: invite.email})}</Text>}
                  {!linkCode && <Button label={t('Use a different code')} size="lg" width="100%" onClick={() => setCode('')} />}
                </VStack>
              </Card>
            )}
            <TextInput label={t('Your name')} description={t('As the family calls you.')} value={name} onChange={setName} size="lg" />
            {phoneInput}
            {invite && <GooglePickPicture many={invite.files.length > 1} />}
            {problem && <Banner status="error" title={problem} />}
          </>
        )}
      </SetupFrame>
    );
  }

  if (step === 'join-password')
    return (
      <SetupFrame
        title={t('Choose your password')}
        step={[2, total]}
        stepNote={t('Your lock password')}
        footer={
          <Button
            label={isBusy ? t('Locking Potli…') : wantsFinish && !approved ? t('Waiting for the family phone…') : t('Next')}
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
              title={t('The code ran out before the family phone allowed this one')}
              description={t('On the family phone, open Add a phone again to show a new code. Then tap the button below and scan it.')}
            />
            <Button label={t('Scan the new code')} variant="primary" size="lg" width="100%" icon={<Icon icon={QrCodeIcon} />} onClick={scanNewCode} />
          </VStack>
        ) : (
        <WaitSteps
          at={approved ? 3 : 1}
          steps={[
            {label: t('Request sent to the family phone')},
            {
              label: t('Family phone presses Allow'),
              note: slowApproval ? t('Still waiting? Check the family phone still shows the code, then tap Allow there.') : t('This moves on by itself. Choose your password meanwhile.'),
            },
            {label: t('This phone joins the family')},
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
        {pwHint}
        <PasswordInput isAlwaysShown label={t('Your password')} description={t('Four simple words with spaces, written on paper.')} value={pw} onChange={setPw} />
        {otherWords}
        {pwProblem && <Banner status="warning" title={pwProblem} />}
        {problem && <Banner status="error" title={problem} />}
      </SetupFrame>
    );

  if (step === 'you')
    return (
      <SetupFrame
        title={t('About you')}
        onBack={() => setStep('welcome')}
        step={[1, total]}
        stepNote={t('About you and family')}
        footer={<Button label={t('Next')} variant="primary" size="lg" width="100%" endContent={<Icon icon={ArrowRightIcon} />} isDisabled={!name.trim()} onClick={() => setStep('password')} />}
      >
        <TextInput label={t('Your name')} description={t('As the family calls you, for example Mom or Rohan.')} value={name} onChange={setName} size="lg" hasAutoFocus />
        {phoneInput}
        <TextInput label={t('You are the family\'s…')} description={t('For example grandfather, mother or eldest son. Potli shows it beside your name.')} value={relation} onChange={setRelation} size="lg" isOptional />
        <Card padding={4}>
          <VStack gap={4}>
            <Heading level={2}>{t('Your family')}</Heading>
            <TextInput label={t('Family name')} description={t('Shown on every family phone, and on a new phone before it joins.')} value={familyName} onChange={setFamilyName} size="lg" isOptional />
            <FamilyPhotoInput name={familyName} photo={familyPhoto} onChange={setFamilyPhoto} />
          </VStack>
        </Card>
      </SetupFrame>
    );

  if (step === 'password')
    return (
      <SetupFrame
        title={t('Choose your password')}
        onBack={() => setStep('you')}
        isBackDisabled={isBusy}
        step={[2, total]}
        stepNote={t('Your lock password')}
        footer={
          <Button
            label={isBusy ? t('Locking Potli…') : t('Next')}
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
        <PasswordInput isAlwaysShown label={t('Your password')} description={t('At least four words.')} value={pw} onChange={setPw} />
        {otherWords}
        {pwProblem && <Banner status="warning" title={pwProblem} />}
        {problem && <Banner status="error" title={problem} />}
      </SetupFrame>
    );

  if (step === 'safecopy')
    return (
      <SetupFrame
        title={t('A safe copy')}
        step={[total, total]}
        stepNote={t('Last step')}
        footer={
          <>
            <Button
              label={t('Keep a safe copy')}
              variant="primary"
              size="lg"
              width="100%"
              icon={<Icon icon={CloudArrowUpIcon} />}
              onClick={() => {
                connectWhenPotliOpens();
                v.enter();
              }}
            />
            <Button label={t('I have no Google account')} variant="ghost" size="lg" width="100%" onClick={v.enter} />
          </>
        }
      >
        <VStack gap={4} hAlign="center">
          <KindChip icon={CloudArrowUpIcon} tone="pink" size={56} />
          <Heading level={2} justify="center">
            {t('Keep a safe copy in Google Drive')}
          </Heading>
          <Text justify="center">{t('If this phone is lost, or the password is forgotten, everything comes back from this copy. Google keeps it locked and cannot read it.')}</Text>
          <Text justify="center" color="secondary">{t('Google asks you to pick your account. Then Potli asks for your fingerprint or password once more.')}</Text>
        </VStack>
      </SetupFrame>
    );

  return (
    <SetupFrame
      title={t('Fingerprint unlock')}
      step={[3, isNewFamily ? total : 3]}
      stepNote={t('Almost done')}
      footer={
        <>
          {passkeysAvailable() && <Button label={t('Turn on fingerprint unlock')} variant="primary" size="lg" width="100%" icon={<Icon icon={FingerPrintIcon} />} isLoading={isBusy} onClick={addFingerprint} />}
          <Button label={t('Not now, use my password')} variant="ghost" size="lg" width="100%" isDisabled={isBusy} onClick={finishSetup} />
        </>
      }
    >
      <VStack gap={4} hAlign="center">
        <KindChip icon={FingerPrintIcon} tone="pink" size={56} />
        <Heading level={2} justify="center">
          {t('Open Potli with your fingerprint')}
        </Heading>
        <Text justify="center">{t('The safest and easiest way in. Your phone keeps the key behind your fingerprint or face, so nobody can guess their way in.')}</Text>
      </VStack>
      {problem && <Banner status="info" title={problem} />}
    </SetupFrame>
  );
}
