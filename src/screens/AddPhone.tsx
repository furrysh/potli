import {nearName, sameName} from '../logic/names';
import type {Member} from '../logic/types';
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
import {CheckCircleIcon, DevicePhoneMobileIcon, EnvelopeIcon} from '@heroicons/react/24/outline';
import {TextInput} from '@astryxdesign/core/TextInput';
import {Dialog} from '@astryxdesign/core/Dialog';
import {WaitSteps} from '../components/WaitSteps';
import {Screen} from '../components/Screen';
import {QrCode} from '../components/QrCode';
import {useNav} from '../app/nav';
import {useStore} from '../app/store';
import {DRIVE_FILES_KEY, ensureGoogle, googleMinutesLeft, useSync} from '../app/sync';
import {useDraft} from '../app/draft';
import {useHoldOpen} from '../app/lock';
import type {DriveFiles} from '../google/drive';
import {peekArrival} from '../google/auth';
import {useVault} from '../app/vault';
import {findJoinRequests, inviteCode, newInvite, readInviteCode, SHOW_WORDS, wordsFor, type Invite} from '../sync/invite';
import type {JoinRequest} from '../vault/vault';
import {t} from '../i18n';


const TRIED_KEY = 'potli-addphone-google';
/** The Gmail chosen for the new phone, kept for the trip to Google (this tab only). */
const EMAIL_KEY = 'potli-addphone-email';
const EMAIL = /^[^\s@,:]{1,64}@[^\s@,:]+\.[^\s@,:]+$/;
/** The Google pass must last this long when the code is made; a longer wait renews it with one tap. */
const GOOGLE_MINUTES = 40;

/** What is kept if Potli locks (or goes to Google) while the code shows, so the same code carries on. */
interface AddPhoneDraft {
  code: string;
}
type Step = 'email' | 'start' | 'code' | 'allow' | 'adding' | 'done' | 'refused' | 'two';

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
  const {me, members, allMembers, devices, saveMembers, profile} = useStore();
  const sync = useSync();
  const draft = useDraft();
  // Potli locked while the code was showing: carry on with the same code, so the
  // new phone's request still matches (a fresh code would never match it).
  const [kept] = useState(() => {
    const d = draft?.takeScreen<AddPhoneDraft>('addPhone');
    const inv = d?.code ? readInviteCode(d.code) : null;
    return inv && inv.expires > Date.now() ? inv : null;
  });
  // The Gmail address the new phone will use: asked first, because only this screen adds one
  // (Kshitij, 21 Dec: no typed address elsewhere, no wrong-account dead end on the new phone).
  const [email, setEmail] = useState<string | null>(() => (peekArrival()?.purpose.kind === 'addPhone' ? sessionStorage.getItem(EMAIL_KEY) : null));
  const [typed, setTyped] = useState('');
  const [step, setStep] = useState<Step>(kept ? 'code' : email ? 'start' : 'email');
  const [invite, setInvite] = useState<Invite | null>(kept);
  const [now, setNow] = useState(() => Date.now());
  const [needsGoogle, setNeedsGoogle] = useState(false);
  const [request, setRequest] = useState<JoinRequest | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const polling = useRef(false);

  const code = invite ? inviteCode(invite) : '';
  const isWaiting = step === 'code' || step === 'allow' || step === 'adding';
  const isExpired = !!invite && step === 'code' && now > invite.expires;
  // Stays open, screen on, while the new phone takes its time.
  useHoldOpen(isWaiting && invite && !isExpired ? invite.expires : null);
  useEffect(() => {
    draft?.putScreen('addPhone', isWaiting && invite && !isExpired ? ({code} satisfies AddPhoneDraft) : null);
  }, [draft, isWaiting, invite, isExpired, code]);
  useEffect(() => {
    if (step !== 'code') return;
    const t = setInterval(() => {
      setNow(Date.now());
      setNeedsGoogle(googleMinutesLeft() < 1);
    }, 5000);
    return () => clearInterval(t);
  }, [step]);
  const words = invite && request ? wordsFor(invite, request) : [];
  // The name the new phone gave: the family member with that name (someone who left
  // included: they come back with their entries), a likely typo of a name, or someone new.
  const exact = useMemo(() => (request ? sameName(request.memberName, allMembers) : null), [request, allMembers]);
  const near = useMemo(() => (request && !exact ? nearName(request.memberName, allMembers) : null), [request, exact, allMembers]);
  const [isNearThem, setNearThem] = useState(true);
  const match = exact ?? (near && isNearThem ? near : null);

  const start = async (tapped = false, to = email) => {
    setProblem(null);
    if (!sync.files || !to) return;
    sessionStorage.setItem(EMAIL_KEY, to);
    // The whole job fits in one Google pass: get a fresh one now if it would run out
    // (once by itself; after that only when tapped, so a closed Google page never loops).
    const tried = Number(sessionStorage.getItem(TRIED_KEY) ?? 0);
    if (googleMinutesLeft() < GOOGLE_MINUTES && !tapped && Date.now() - tried < 60_000) return setProblem(t('Google sign-in did not finish.'));
    sessionStorage.setItem(TRIED_KEY, String(Date.now()));
    if (!ensureGoogle(GOOGLE_MINUTES, {kind: 'addPhone'})) return;
    // Bring the family copy up to date first (older families move into one file here),
    // so the new phone picks just that one file: entries and documents are both inside.
    await sync.syncNow(false);
    const files = (await v.vault!.setting<DriveFiles>(DRIVE_FILES_KEY)) ?? sync.files;
    if (!files?.main) return setProblem(t('Could not get the family copy ready in Google Drive. Please try again.'));
    // The new phone's Gmail can open the family copy before it scans (Google sends it no email).
    const shared = await sync.shareWith(to);
    if (shared === 'not-google') {
      sessionStorage.removeItem(EMAIL_KEY);
      setEmail(null);
      setTyped(to);
      setStep('email');
      return setProblem(t('Google has no account called {email}. Check the spelling, then try again.', {email: to}));
    }
    if (shared === 'failed') return setProblem(t('Could not let {email} open the family copy. Check the internet, then try again.', {email: to}));
    sessionStorage.removeItem(EMAIL_KEY);
    setInvite(newInvite(Date.now(), [files.main], v.session!.identity.deviceId, profile?.name ?? '', '', to));
    setNow(Date.now());
    setNeedsGoogle(false);
    setStep('code');
  };

  const started = useRef(!!kept);
  const choose = (to: string) => {
    const mail = to.trim().toLowerCase();
    if (!EMAIL.test(mail)) return;
    setEmail(mail);
    setStep('start');
    started.current = true;
    void start(true, mail);
  };
  // Addresses already on the family copy, to choose with one tap (another phone for the same person).
  const askedPeople = useRef(false);
  useEffect(() => {
    if (step !== 'email' || askedPeople.current || sync.people !== null) return;
    askedPeople.current = true;
    void sync.loadPeople(false);
  }, [step, sync]);
  const known = (sync.people ?? []).filter(a => a.kind === 'user' && !!a.email).map(a => a.email);

  // Straight to the code once the Gmail is chosen (after Google, if the pass needed renewing).
  useEffect(() => {
    if (started.current || !sync.files || !email) return;
    // Just back from Google: wait until Potli has taken the new pass.
    if (peekArrival()?.purpose.kind === 'addPhone' && sync.backFrom !== 'addPhone') return;
    started.current = true;
    void start();
  });

  // Keeps looking while Allow is on screen too: a second phone answering the same
  // code means someone else has it, and then neither is allowed.
  useEffect(() => {
    if ((step !== 'code' && step !== 'allow') || !invite || (step === 'code' && isExpired)) return;
    let alive = true;
    const tick = async () => {
      if (!alive || polling.current) return;
      polling.current = true;
      try {
        const r = await sync.remote(false);
        const reqs = (r ? await findJoinRequests(r, invite) : []).filter(q => !devices.some(d => d.deviceId === q.deviceId));
        if (!alive) return;
        if (reqs.length > 1) {
          setRequest(null);
          setStep('two');
        } else if (reqs.length === 1 && step === 'code') {
          setRequest(reqs[0]);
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
  }, [step, invite, isExpired, sync, devices]);

  const approve = async (person: Member | null = match) => {
    if (!request || !v.session) return;
    setStep('adding');
    setProblem(null);
    try {
      let id = person?.id ?? null;
      if (!id) {
        id = newMemberId();
        if (!(await saveMembers([...members, {id, name: request.memberName.trim(), relation: ''}]))) throw new Error('members');
      } else if (person?.leftAt) {
        // Back in the family, with their entries.
        const {leftAt: _gone, ...back} = person;
        if (!(await saveMembers([...members, back]))) throw new Error('members');
      }
      const {sealedFamilyKey} = await v.session.approveDevice(request, id);
      // The same phone coming back (erased, or Potli deleted and installed again): its old entry goes.
      for (const d of replacedFor(person)) await v.session.removeDevice(d.deviceId).catch(() => undefined);
      const res = await sync.syncNow(false, {[request.deviceId]: sealedFamilyKey});
      if (!res?.ok) throw new Error('sync');
      setStep('done');
    } catch {
      setProblem(t('Could not finish adding the phone. Check the internet, then press Allow again.'));
      setStep('allow');
    }
  };

  if (!sync.files)
    return (
      <Screen title={t('Add a phone')}>
        <Banner status="info" title={t('First connect the family copy in Google Drive')} description={t('Go to Settings, then Family copy in Google Drive.')} />
        <Button label={t('Open Settings')} variant="primary" size="lg" width="100%" onClick={() => nav.replace({name: 'settings'})} />
      </Screen>
    );

  const who = request ? (match?.id === me ? 'you' : (match?.name ?? request.memberName.trim())) : '';
  // Same person, same kind of phone, already on the list: it is this phone from before (erased, or Potli installed again).
  const replacedFor = (person: Member | null) =>
    request && person ? devices.filter(d => d.memberId === person.id && d.deviceName === request.deviceName && d.deviceId !== request.deviceId && d.deviceId !== v.session?.identity.deviceId) : [];
  const replaced = replacedFor(match);
  const allowTitle = near && !exact ? t('Allow this phone?') : who === 'you' ? t('Allow your other phone?') : t('Allow {name}’s phone?', {name: who});
  return (
    <Screen title={t('Add a phone')}>
      {step === 'email' && (
        <VStack gap={4}>
          {problem && <Banner status="error" title={problem} />}
          <Card padding={4}>
            <VStack gap={3}>
              <Heading level={2}>{t('Which Gmail will the new phone use?')}</Heading>
              <Text color="secondary">{t('Potli lets this Gmail open the family copy. The new phone then signs in to Google with it, so nobody picks the wrong account.')}</Text>
              {known.length > 0 && <Text weight="semibold">{t('Already in the family')}</Text>}
              {known.map(a => (
                <Button key={a} label={a} size="lg" width="100%" icon={<Icon icon={EnvelopeIcon} />} onClick={() => choose(a)} />
              ))}
              <TextInput label={known.length ? t('Or type a new Gmail address') : t('Gmail address')} type="email" value={typed} onChange={setTyped} size="lg" />
              <Button label={t('Next')} variant="primary" size="lg" width="100%" isDisabled={!EMAIL.test(typed.trim())} onClick={() => choose(typed)} />
            </VStack>
          </Card>
        </VStack>
      )}

      {step === 'start' &&
        (problem ? (
          <VStack gap={3}>
            <Banner status="error" title={problem} />
            <Button label={t('Try again')} variant="primary" size="lg" width="100%" onClick={() => void start(true)} />
          </VStack>
        ) : (
          <WaitSteps at={0} steps={[{label: t('Getting the family copy ready'), note: t('Checking Google Drive. A few seconds.')}, {label: t('Showing the code to scan')}]} />
        ))}

      {step === 'code' && invite && isExpired && (
        <VStack gap={3}>
          <Banner status="warning" title={t('This code ran out')} description={t('A code works for an hour. Make a new one, then scan it again with the new phone.')} />
          <Button label={t('Make a new code')} variant="primary" size="lg" width="100%" onClick={() => void start(true)} />
        </VStack>
      )}
      {step === 'code' && invite && !isExpired && needsGoogle && (
        <VStack gap={3}>
          <Banner status="info" title={t('Google needs a quick check')} description={t('Then Potli keeps waiting for the new phone, with the same code.')} />
          <Button label={t('Continue with Google')} variant="primary" size="lg" width="100%" onClick={() => void ensureGoogle(GOOGLE_MINUTES, {kind: 'addPhone'})} />
        </VStack>
      )}
      {step === 'code' && invite && !isExpired && (
        <Card padding={4}>
          <VStack gap={4} hAlign="center">
            {profile && <FamilyBadge profile={profile} />}
            <Heading level={2}>{t('Scan this with the new phone')}</Heading>
            <Text justify="center">{t('On that phone, open potli-furrysh.github.io/potli, tap “Join my family\'s Potli”, then “Scan the code”.')}</Text>
            {invite.email && <Text weight="semibold" justify="center">{t('It signs in to Google with {email}.', {email: invite.email})}</Text>}
            <Center>
              <QrCode text={joinLink(code)} size={Math.min(340, Math.max(240, window.innerWidth - 72))} label={t('Invite code for the new phone')} />
            </Center>
            <Text color="secondary" justify="center">
              {t('Keep this screen open. It stays on by itself. Take your time: the code works for an hour.')}
            </Text>
            <Button label={t('Copy the code instead')} size="lg" width="100%" onClick={() => void navigator.clipboard?.writeText(code)} />
          </VStack>
        </Card>
      )}
      {step === 'code' && invite && !isExpired && (
        <WaitSteps
          at={1}
          steps={[
            {label: t('Code ready')},
            {label: t('Waiting for the new phone'), note: t('It scans the code, signs in to Google, picks the Potli file, then shows up here by itself.')},
            {label: t('You tap Allow')},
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
              <Text justify="center">{profile?.name ? t('“{deviceName}” scanned your code and wants to join {family}.', {deviceName: request.deviceName, family: profile.name}) : t('“{deviceName}” scanned your code and wants to join the family.', {deviceName: request.deviceName})}</Text>
              {near && step === 'allow' ? (
                <Text color="secondary" justify="center">
                  {near.leftAt ? t('The name typed was “{memberName}”. Is this {name}, who was in the family before?', {memberName: request.memberName.trim(), name: near.name}) : t('The name typed was “{memberName}”. Is this {name}?', {memberName: request.memberName.trim(), name: near.name})}
                </Text>
              ) : (
                <Text color="secondary" justify="center">
                  {match ? match.leftAt ? t('{name} was in the family before: they come back, with their entries.', {name: match.name}) : t('{name} is already in the family: this becomes their phone.', {name: match.name}) : t('{memberName} will be added to the family.', {memberName: request.memberName.trim()})}
                </Text>
              )}
              {replaced.length > 0 && (
                <Text color="secondary" justify="center">
                  {t('It replaces the old “{deviceName}” on the list, which no longer has Potli.', {deviceName: request.deviceName})}
                </Text>
              )}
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
                steps={[{label: t('Allowed')}, {label: t('Saving to the family copy in Google Drive'), note: t('Takes a few seconds. Keep Potli open.')}, {label: t('The new phone opens')}]}
              />
            )}
            {problem && <Banner status="error" title={problem} />}
            {step === 'allow' && (
              <VStack gap={3}>
                {near ? (
                  <>
                    <Button label={t('Allow, it is {name}', {name: near.name})} variant="primary" size="lg" width="100%" onClick={() => { setNearThem(true); void approve(near); }} />
                    <Button label={t('Allow as someone new: {memberName}', {memberName: request.memberName.trim()})} size="lg" width="100%" onClick={() => { setNearThem(false); void approve(null); }} />
                  </>
                ) : (
                  <Button label={t('Allow')} variant="primary" size="lg" width="100%" onClick={() => void approve()} />
                )}
                <Button label={t('Cancel, don\'t add it')} size="lg" width="100%" onClick={() => setStep('refused')} />
                <Text color="secondary" justify="center">
                  {t('Only allow a phone you can see beside you.')}
                </Text>
              </VStack>
            )}
          </VStack>
        </Dialog>
      )}

      {step === 'two' && (
        <VStack gap={3}>
          <Banner status="error" title={t('Two phones answered this code, so neither was added.')} description={t('Someone else may have the code, from a photo or a copy. Make a new code, and show it only to the phone beside you.')} />
          <Button label={t('Make a new code')} variant="primary" size="lg" width="100%" onClick={() => void start(true)} />
        </VStack>
      )}

      {step === 'refused' && (
        <Banner status="error" title={t('Stopped. The phone was not added.')} description={t('Only allow a phone you can see beside you. Start again if you want to add it.')} />
      )}

      {step === 'done' && request && (
        <VStack gap={4}>
          <Banner status="success" icon={<Icon icon={CheckCircleIcon} />} title={t('{memberName} is in', {memberName: request.memberName.trim()})} description={t('{deviceName} was added. Every family phone will show that you added it, in person.', {deviceName: request.deviceName})} />
          <Button label={t('Done')} variant="primary" size="lg" width="100%" onClick={() => nav.back()} />
        </VStack>
      )}
    </Screen>
  );
}
