import {useEffect, useMemo, useRef, useState} from 'react';
import {FamilyBadge} from '../components/FamilyBadge';
import {VStack} from '@astryxdesign/core/VStack';
import {HStack} from '@astryxdesign/core/HStack';
import {Heading} from '@astryxdesign/core/Heading';
import {Text} from '@astryxdesign/core/Text';
import {Button} from '@astryxdesign/core/Button';
import {Banner} from '@astryxdesign/core/Banner';
import {Card} from '@astryxdesign/core/Card';
import {Center} from '@astryxdesign/core/Center';
import {Badge} from '@astryxdesign/core/Badge';
import {Icon} from '@astryxdesign/core/Icon';
import {CheckCircleIcon, DevicePhoneMobileIcon} from '@heroicons/react/24/outline';
import {Dialog} from '@astryxdesign/core/Dialog';
import {WaitSteps} from '../components/WaitSteps';
import {Screen} from '../components/Screen';
import {QrCode} from '../components/QrCode';
import {useNav} from '../app/nav';
import {useStore} from '../app/store';
import {DRIVE_FILES_KEY, ensureGoogle, googleMinutesLeft, useSync} from '../app/sync';
import type {DriveFiles} from '../google/drive';
import {peekArrival} from '../google/auth';
import {useVault} from '../app/vault';
import {findJoinRequest, inviteCode, newInvite, SHOW_WORDS, wordsFor, type Invite} from '../sync/invite';
import type {JoinRequest} from '../vault/vault';


const TRIED_KEY = 'potli-addphone-google';
type Step = 'start' | 'code' | 'allow' | 'adding' | 'done' | 'refused';

function newMemberId(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(9)), b => b.toString(16).padStart(2, '0')).join('');
}

/** Link the new phone's camera opens; the code after # never reaches any website. */
export function joinLink(code: string): string {
  // The code uses only letters, digits and - _ . : so it goes in as it is: a shorter link makes a QR code that is easier to scan.
  return `${location.origin}${location.pathname}#join=${code}`;
}

/**
 * Adding a family phone, in person (review F4): show a code (its secret proves
 * the phones met), the new phone says who it is, then allow it with one tap.
 * Google is checked before the code, so nothing leaves for Google halfway.
 */
export function AddPhone() {
  const nav = useNav();
  const v = useVault();
  const {me, members, devices, saveMembers, profile} = useStore();
  const sync = useSync();
  const [step, setStep] = useState<Step>('start');
  const [invite, setInvite] = useState<Invite | null>(null);
  const [request, setRequest] = useState<JoinRequest | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const polling = useRef(false);

  const code = invite ? inviteCode(invite) : '';
  const words = invite && request ? wordsFor(invite, request) : [];
  // The name the new phone gave: the family member with that name, or someone new.
  const match = useMemo(() => {
    const n = request?.memberName.trim().toLowerCase();
    return n ? (members.find(m => m.name.trim().toLowerCase() === n) ?? null) : null;
  }, [request, members]);

  const start = async (tapped = false) => {
    setProblem(null);
    if (!sync.files) return;
    // The whole job fits in one Google pass: get a fresh one now if it would run out
    // (once by itself; after that only when tapped, so a closed Google page never loops).
    const tried = Number(sessionStorage.getItem(TRIED_KEY) ?? 0);
    if (googleMinutesLeft() < 25 && !tapped && Date.now() - tried < 60_000) return setProblem('Google sign-in did not finish.');
    sessionStorage.setItem(TRIED_KEY, String(Date.now()));
    if (!ensureGoogle(25, {kind: 'addPhone'})) return;
    // Bring the family copy up to date first (older families move into one file here),
    // so the new phone picks just that one file: entries and documents are both inside.
    await sync.syncNow(false);
    const files = (await v.vault!.setting<DriveFiles>(DRIVE_FILES_KEY)) ?? sync.files;
    if (!files?.main) return setProblem('Could not get the family copy ready in Google Drive. Please try again.');
    setInvite(newInvite(Date.now(), [files.main], v.session!.identity.deviceId, profile?.name ?? ''));
    setStep('code');
  };

  // Straight to the code (after Google, if the pass needed renewing).
  const started = useRef(false);
  useEffect(() => {
    if (started.current || !sync.files) return;
    // Just back from Google: wait until Potli has taken the new pass.
    if (peekArrival()?.purpose.kind === 'addPhone' && sync.backFrom !== 'addPhone') return;
    started.current = true;
    void start();
  });

  useEffect(() => {
    if (step !== 'code' || !invite) return;
    let alive = true;
    const tick = async () => {
      if (!alive || polling.current) return;
      polling.current = true;
      try {
        const r = await sync.remote(false);
        const req = r ? await findJoinRequest(r, invite) : null;
        if (alive && req && !devices.some(d => d.deviceId === req.deviceId)) {
          setRequest(req);
          setStep('allow');
        }
      } catch {
        /* try again on the next tick */
      } finally {
        polling.current = false;
      }
    };
    const t = setInterval(tick, 2500);
    void tick();
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [step, invite, sync, devices]);

  const approve = async () => {
    if (!request || !v.session) return;
    setStep('adding');
    setProblem(null);
    try {
      let id = match?.id ?? null;
      if (!id) {
        id = newMemberId();
        if (!(await saveMembers([...members, {id, name: request.memberName.trim(), relation: ''}]))) throw new Error('members');
      }
      const {sealedFamilyKey} = await v.session.approveDevice(request, id);
      const res = await sync.syncNow(false, {[request.deviceId]: sealedFamilyKey});
      if (!res?.ok) throw new Error('sync');
      setStep('done');
    } catch {
      setProblem('Could not finish adding the phone. Check the internet, then press Allow again.');
      setStep('allow');
    }
  };

  if (!sync.files)
    return (
      <Screen title="Add a phone">
        <Banner status="info" title="First connect the family copy in Google Drive" description="Go to Settings, then Family copy in Google Drive." />
        <Button label="Open Settings" variant="primary" size="lg" width="100%" onClick={() => nav.replace({name: 'settings'})} />
      </Screen>
    );

  const who = request ? (match?.id === me ? 'you' : request.memberName.trim()) : '';
  const allowTitle = `Allow ${who === 'you' ? 'your other phone' : `${who}'s phone`}?`;
  return (
    <Screen title="Add a phone">
      {step === 'start' &&
        (problem ? (
          <VStack gap={3}>
            <Banner status="error" title={problem} />
            <Button label="Try again" variant="primary" size="lg" width="100%" onClick={() => void start(true)} />
          </VStack>
        ) : (
          <WaitSteps at={0} steps={[{label: 'Getting the family copy ready', note: 'Checking Google Drive. A few seconds.'}, {label: 'Showing the code to scan'}]} />
        ))}

      {step === 'code' && invite && (
        <Card padding={4}>
          <VStack gap={4} hAlign="center">
            {profile && <FamilyBadge profile={profile} />}
            <Heading level={2}>Scan this with the new phone</Heading>
            <Text justify="center">On that phone, open potli.furrysh.com, tap “Join my family's Potli”, then “Scan the code”.</Text>
            <Center>
              <QrCode text={joinLink(code)} size={Math.min(340, Math.max(240, window.innerWidth - 72))} label="Invite code for the new phone" />
            </Center>
            <Text color="secondary" justify="center">
              Keep this screen open. Potli will ask you to allow the phone. The code works for 15 minutes.
            </Text>
            <Button label="Copy the code instead" size="lg" width="100%" onClick={() => void navigator.clipboard?.writeText(code)} />
          </VStack>
        </Card>
      )}
      {step === 'code' && invite && (
        <WaitSteps
          at={1}
          steps={[
            {label: 'Code ready'},
            {label: 'Waiting for the new phone', note: 'It scans the code, picks the Potli file in Google, then shows up here by itself.'},
            {label: 'You tap Allow'},
          ]}
        />
      )}

      {(step === 'allow' || step === 'adding') && request && (
        <Dialog isOpen variant="fullscreen" purpose="required" padding={5} onOpenChange={() => undefined} aria-label={allowTitle}>
          <VStack gap={5} vAlign="between" minHeight="100%">
            <VStack gap={3} hAlign="center">
              <Icon icon={DevicePhoneMobileIcon} size="lg" color="accent" />
              <Heading level={1} justify="center">
                {allowTitle}
              </Heading>
              <Text justify="center">{`“${request.deviceName}” scanned your code and wants to join${profile?.name ? ` ${profile.name}` : ' the family'}.`}</Text>
              <Text color="secondary" justify="center">
                {match ? `${match.name} is already in the family: this becomes their phone.` : `${request.memberName.trim()} will be added to the family.`}
              </Text>
            </VStack>
            {SHOW_WORDS && (
              <HStack gap={2} wrap="wrap" hAlign="center">
                {words.map((w, i) => (
                  <Badge key={i} variant="blue" label={`${i + 1}. ${w}`} />
                ))}
              </HStack>
            )}
            {step === 'adding' && (
              <WaitSteps
                at={1}
                steps={[{label: 'Allowed'}, {label: 'Saving to the family copy in Google Drive', note: 'Takes a few seconds. Keep Potli open.'}, {label: 'The new phone opens'}]}
              />
            )}
            {problem && <Banner status="error" title={problem} />}
            {step === 'allow' && (
              <VStack gap={3}>
                <Button label="Allow" variant="primary" size="lg" width="100%" onClick={() => void approve()} />
                <Button label="Cancel, don't add it" size="lg" width="100%" onClick={() => setStep('refused')} />
                <Text color="secondary" justify="center">
                  Only allow a phone you can see beside you.
                </Text>
              </VStack>
            )}
          </VStack>
        </Dialog>
      )}

      {step === 'refused' && (
        <Banner status="error" title="Stopped. The phone was not added." description="Only allow a phone you can see beside you. Start again if you want to add it." />
      )}

      {step === 'done' && request && (
        <VStack gap={4}>
          <Banner status="success" icon={<Icon icon={CheckCircleIcon} />} title={`${request.memberName.trim()} is in`} description={`${request.deviceName} was added. Every family phone will show that you added it, in person.`} />
          <Button label="Done" variant="primary" size="lg" width="100%" onClick={() => nav.back()} />
        </VStack>
      )}
    </Screen>
  );
}
