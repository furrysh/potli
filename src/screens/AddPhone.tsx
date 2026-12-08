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
import {List, ListItem} from '@astryxdesign/core/List';
import {CheckCircleIcon, UserPlusIcon, UserIcon} from '@heroicons/react/24/outline';
import {Screen} from '../components/Screen';
import {QrCode} from '../components/QrCode';
import {useNav} from '../app/nav';
import {useStore} from '../app/store';
import {DRIVE_FILES_KEY, useSync} from '../app/sync';
import type {DriveFiles} from '../google/drive';
import {useVault} from '../app/vault';
import {findJoinRequest, inviteCode, newInvite, wordsFor, type Invite} from '../sync/invite';
import type {JoinRequest} from '../vault/vault';

type Step = 'start' | 'code' | 'words' | 'who' | 'adding' | 'done' | 'mismatch';

function newMemberId(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(9)), b => b.toString(16).padStart(2, '0')).join('');
}

/** Link the new phone's camera opens; the code after # never reaches any website. */
export function joinLink(code: string): string {
  // The code uses only letters, digits and - _ . : so it goes in as it is: a shorter link makes a QR code that is easier to scan.
  return `${location.origin}${location.pathname}#join=${code}`;
}

/**
 * Adding a family phone, in person (review F4): show a code, wait for the
 * new phone, check the six words match on both screens, then approve.
 */
export function AddPhone() {
  const nav = useNav();
  const v = useVault();
  const {members, devices, saveMembers, profile} = useStore();
  const sync = useSync();
  const [step, setStep] = useState<Step>('start');
  const [invite, setInvite] = useState<Invite | null>(null);
  const [request, setRequest] = useState<JoinRequest | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const polling = useRef(false);

  const code = invite ? inviteCode(invite) : '';
  const words = invite && request ? wordsFor(invite, request) : [];
  const people = useMemo(() => members.filter(m => !m.caretakerId), [members]);

  const start = async (interactive = true) => {
    setProblem(null);
    if (!sync.files) return;
    let main = sync.files.main;
    if (!main) {
      // An older family copy moves into one file first (one file for the new phone to pick).
      await sync.syncNow(interactive);
      main = (await v.vault!.setting<DriveFiles>(DRIVE_FILES_KEY))?.main;
      if (!main) return setProblem('Could not get the family copy ready in Google Drive. Please try again.');
    }
    const r = await sync.remote(interactive);
    if (!r) return interactive ? setProblem('Could not sign in to Google. Please try again.') : undefined;
    setInvite(newInvite(Date.now(), [main], v.session!.identity.deviceId, profile?.name ?? ''));
    setStep('code');
  };

  // Back from Google sign-in: go straight on to the code, no second tap.
  const resumed = useRef(false);
  useEffect(() => {
    if (resumed.current || sync.backFrom !== 'addPhone' || !sync.files) return;
    resumed.current = true;
    void start(false);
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
          setStep('words');
        }
      } finally {
        polling.current = false;
      }
    };
    const t = setInterval(tick, 3000);
    void tick();
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [step, invite, sync, devices]);

  const approve = async (memberId: string | null) => {
    if (!request || !v.session) return;
    setStep('adding');
    try {
      let id = memberId;
      if (!id) {
        id = newMemberId();
        if (!(await saveMembers([...members, {id, name: request.memberName, relation: ''}]))) throw new Error('members');
      }
      const {sealedFamilyKey} = await v.session.approveDevice(request, id);
      const res = await sync.syncNow(true, {[request.deviceId]: sealedFamilyKey});
      if (!res?.ok) throw new Error('sync');
      setStep('done');
    } catch {
      setProblem('Could not finish adding the phone. Check the internet and try again.');
      setStep('who');
    }
  };

  if (!sync.files)
    return (
      <Screen title="Add a phone">
        <Banner status="info" title="First connect the family copy in Google Drive" description="Go to Settings, then Family copy in Google Drive." />
        <Button label="Open Settings" variant="primary" size="lg" width="100%" onClick={() => nav.replace({name: 'settings'})} />
      </Screen>
    );

  return (
    <Screen title="Add a phone">
      {step === 'start' && (
        <Card padding={4}>
          <VStack gap={3}>
            <Heading level={2}>Do this with the other phone beside you</Heading>
            <Text>On the new phone, open Potli and tap "Join my family's Potli". Then tap the button below on this phone.</Text>
            <Text color="secondary">If Potli needs your Google account, it opens Google first, then comes back and shows the code by itself.</Text>
            {problem && <Banner status="error" title={problem} />}
            <Button label="Show the invite code" variant="primary" size="lg" width="100%" onClick={() => void start()} />
          </VStack>
        </Card>
      )}

      {step === 'code' && invite && (
        <Card padding={4}>
          <VStack gap={4} hAlign="center">
            {profile && <FamilyBadge profile={profile} />}
            <Heading level={2}>Scan this with the new phone</Heading>
            <Text justify="center">In Potli on the new phone, tap “Join my family's Potli”, then “Scan the code”.</Text>
            <Center>
              <QrCode text={joinLink(code)} size={Math.min(340, Math.max(240, window.innerWidth - 72))} label="Invite code for the new phone" />
            </Center>
            <Text color="secondary" justify="center">
              Waiting for the new phone… The code works for 15 minutes.
            </Text>
            <Button label="Copy the code instead" size="lg" width="100%" onClick={() => void navigator.clipboard?.writeText(code)} />
          </VStack>
        </Card>
      )}

      {step === 'words' && request && (
        <Card padding={4}>
          <VStack gap={4}>
            <Heading level={2}>Do these six words match the other phone?</Heading>
            <Text color="secondary">{`"${request.deviceName}" for ${request.memberName}`}</Text>
            <HStack gap={2} wrap="wrap">
              {words.map((w, i) => (
                <Badge key={i} variant="blue" label={`${i + 1}. ${w}`} />
              ))}
            </HStack>
            <Button label="Yes, all six match" variant="primary" size="lg" width="100%" onClick={() => setStep('who')} />
            <Button label="No, they are different" variant="destructive" size="lg" width="100%" onClick={() => setStep('mismatch')} />
          </VStack>
        </Card>
      )}

      {step === 'mismatch' && (
        <Banner status="error" title="Stopped. The phone was not added." description="Different words mean the request did not come from the phone beside you. Start again, and only add a phone you can see." />
      )}

      {(step === 'who' || step === 'adding') && request && (
        <Card padding={3}>
          <VStack gap={3}>
            <Heading level={2}>Whose phone is it?</Heading>
            {problem && <Banner status="error" title={problem} />}
            <List hasDividers density="spacious">
              {people.map(m => (
                <ListItem key={m.id} itemKey={m.id} startContent={<Icon icon={UserIcon} size="lg" />} label={<Text size="lg" weight="semibold">{m.name}</Text>} onClick={() => approve(m.id)} />
              ))}
              <ListItem itemKey="new" startContent={<Icon icon={UserPlusIcon} size="lg" />} label={<Text size="lg" weight="semibold">{`New family member: ${request.memberName}`}</Text>} onClick={() => approve(null)} />
            </List>
            {step === 'adding' && <Text color="secondary">Adding the phone…</Text>}
          </VStack>
        </Card>
      )}

      {step === 'done' && request && (
        <VStack gap={4}>
          <Banner status="success" icon={<Icon icon={CheckCircleIcon} />} title={`${request.deviceName} was added`} description="Every family phone will show that it was added by you, checked in person." />
          <Button label="Done" variant="primary" size="lg" width="100%" onClick={() => nav.back()} />
        </VStack>
      )}
    </Screen>
  );
}
