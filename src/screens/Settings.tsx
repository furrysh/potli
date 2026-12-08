import {Card} from '@astryxdesign/core/Card';
import {useState} from 'react';
import {VStack} from '@astryxdesign/core/VStack';
import {Heading} from '@astryxdesign/core/Heading';
import {Text} from '@astryxdesign/core/Text';
import {Button} from '@astryxdesign/core/Button';
import {Banner} from '@astryxdesign/core/Banner';
import {Divider} from '@astryxdesign/core/Divider';
import {Icon} from '@astryxdesign/core/Icon';
import {List, ListItem} from '@astryxdesign/core/List';
import {MetadataList, MetadataListItem} from '@astryxdesign/core/MetadataList';
import {ChevronRightIcon, FingerPrintIcon, TrashIcon, InformationCircleIcon, CloudIcon, SunIcon, MoonIcon, DevicePhoneMobileIcon, SparklesIcon, UsersIcon} from '@heroicons/react/24/outline';
import {memberName} from '../app/family';
import {useSync} from '../app/sync';
import {FamilyPhotoInput} from '../components/FamilyPhotoInput';
import type {DriveAccess} from '../google/drive';
import {Badge} from '@astryxdesign/core/Badge';
import {TextInput} from '@astryxdesign/core/TextInput';
import {Screen} from '../components/Screen';
import {useNav} from '../app/nav';
import {useStore} from '../app/store';
import {useVault} from '../app/vault';
import {exampleItems} from '../data/examples';
import {AlertDialog} from '@astryxdesign/core/AlertDialog';
import {passkeysAvailable} from '../crypto/passkey';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {GRACE_CHOICES, lockGraceMinutes, setLockGraceMinutes} from '../app/lock';
import {useLook, type LookMode} from '../app/look';
import {InstallSteps, useNeedsInstall} from '../components/InstallSteps';

declare const __BUILD_ID__: string;
import {APP_VERSION} from '../app/version';

export function Settings() {
  const nav = useNav();
  const v = useVault();
  const {items, me, saveItem, moveToBin} = useStore();
  const [fingerprint, setFingerprint] = useState<'idle' | 'busy' | 'failed' | 'cancelled'>('idle');
  const [isErasing, setErasing] = useState(false);
  const [isAddingExamples, setAddingExamples] = useState(false);
  const look = useLook();
  const needsInstall = useNeedsInstall();
  const binCount = items.filter(i => i.inBin).length;
  const examples = items.filter(i => i.id.startsWith('example-') && !i.inBin);

  const turnOnFingerprint = async () => {
    if (!v.session || !v.vault) return;
    setFingerprint('busy');
    const r = await v.session.addPasskey(v.vault, memberName(me));
    if (r.ok) {
      await v.refresh();
      setFingerprint('idle');
    } else setFingerprint(r.reason === 'cancelled' ? 'cancelled' : 'failed');
  };

  const addExamples = async () => {
    setAddingExamples(true);
    for (const ex of exampleItems(me)) if (!items.some(i => i.id === ex.id)) await saveItem(ex);
    setAddingExamples(false);
  };

  return (
    <Screen title="Settings">
      <Card padding={3}>
      <List hasDividers density="spacious">
        <ListItem
          startContent={<Icon icon={FingerPrintIcon} size="lg" />}
          label={<Text size="lg" weight="semibold">Phone check</Text>}
          description="Can this phone use a fingerprint?"
          endContent={<Icon icon={ChevronRightIcon} />}
          onClick={() => nav.go({name: 'phoneCheck'})}
        />
        <ListItem
          startContent={<Icon icon={TrashIcon} size="lg" />}
          label={<Text size="lg" weight="semibold">Bin</Text>}
          description={binCount ? `${binCount} deleted, kept for 30 days` : 'Empty'}
          endContent={<Icon icon={ChevronRightIcon} />}
          onClick={() => nav.go({name: 'bin'})}
        />
        <ListItem
          startContent={<Icon icon={InformationCircleIcon} size="lg" />}
          label={<Text size="lg" weight="semibold">About Potli</Text>}
          endContent={<Icon icon={ChevronRightIcon} />}
          onClick={() => nav.go({name: 'about'})}
        />
      </List>
      </Card>

      {needsInstall && (
        <>
          <Divider />
          <InstallSteps />
        </>
      )}

      <Divider />
      <VStack gap={3}>
        <Heading level={2}>Fingerprint unlock</Heading>
        {v.hasPasskey ? (
          <Banner status="success" icon={<Icon icon={FingerPrintIcon} />} title="On. Potli opens with your fingerprint or face." />
        ) : (
          <>
            <Text color="secondary">Off. Potli asks for your password each time. Fingerprint is safer and quicker.</Text>
            {fingerprint === 'failed' && <Banner status="info" title="This phone or browser cannot use fingerprint unlock for Potli." />}
            {fingerprint === 'cancelled' && <Banner status="info" title="Fingerprint was cancelled. You can try again." />}
            {passkeysAvailable() && <Button label="Turn on fingerprint unlock" variant="primary" size="lg" width="100%" isLoading={fingerprint === 'busy'} onClick={turnOnFingerprint} />}
          </>
        )}
      </VStack>

      <Divider />
      <VStack gap={3}>
        <Heading level={2}>How Potli looks</Heading>
        <SegmentedControl label="How Potli looks" size="lg" layout="fill" value={look.mode} onChange={v => look.setMode(v as LookMode)}>
          <SegmentedControlItem value="light" label="Light" icon={<Icon icon={SunIcon} />} />
          <SegmentedControlItem value="dark" label="Dark" icon={<Icon icon={MoonIcon} />} />
          <SegmentedControlItem value="system" label="Phone" icon={<Icon icon={DevicePhoneMobileIcon} />} />
        </SegmentedControl>
      </VStack>

      <Divider />
      <LockGrace />

      <Divider />
      <FamilySection />

      <Divider />
      <DriveSection />

      <Divider />
      <VStack gap={3}>
        <Heading level={2}>Try Potli with examples</Heading>
        <Text color="secondary">Adds made-up cards, logins, accounts and policies so you can see how Potli works. Never type real PINs in this test version.</Text>
        <Button label="Add made-up examples" size="lg" width="100%" icon={<Icon icon={SparklesIcon} />} isLoading={isAddingExamples} onClick={addExamples} />
        {examples.length > 0 && <Button label={`Move the ${examples.length} examples to the Bin`} variant="ghost" size="lg" width="100%" onClick={() => examples.forEach(e => moveToBin(e.id))} />}
      </VStack>

      <Divider />
      <VStack gap={3}>
        <Heading level={2}>App version</Heading>
        <MetadataList>
          <MetadataListItem label="Version">
            <Text size="lg">{APP_VERSION} (test version)</Text>
          </MetadataListItem>
          <MetadataListItem label="Fingerprint">
            <Text size="lg" hasTabularNumbers>{__BUILD_ID__}</Text>
          </MetadataListItem>
        </MetadataList>
      </VStack>

      <Divider />
      <VStack gap={3}>
        <Heading level={2}>Erase Potli from this phone</Heading>
        <Text color="secondary">Removes everything Potli keeps on this phone. Until family sharing is ready, there is no other copy.</Text>
        <Button label="Erase Potli from this phone" variant="destructive" size="lg" width="100%" onClick={() => setErasing(true)} />
      </VStack>
      {isErasing && (
        <AlertDialog
          isOpen
          onOpenChange={o => !o && setErasing(false)}
          title="Erase Potli from this phone?"
          description="Everything Potli keeps on this phone is removed for good. This cannot be undone."
          actionLabel="Erase everything"
          cancelLabel="Keep it"
          onAction={() => void v.erase()}
        />
      )}
    </Screen>
  );
}

/** How long Potli stays open after the screen goes dark or another app opens. */
function LockGrace() {
  const [minutes, setMinutes] = useState(lockGraceMinutes());
  return (
    <VStack gap={3}>
      <Heading level={2}>Lock after leaving Potli</Heading>
      <Text color="secondary">If the screen goes dark or you open another app, Potli waits this long before it locks, so you do not lose what you were typing.</Text>
      <SegmentedControl
        label="Lock after leaving Potli"
        size="lg"
        layout="fill"
        value={String(minutes)}
        onChange={v => {
          setLockGraceMinutes(Number(v));
          setMinutes(Number(v));
        }}
      >
        {GRACE_CHOICES.map(n => (
          <SegmentedControlItem key={n} value={String(n)} label={n === 0 ? 'At once' : `${n} min`} />
        ))}
      </SegmentedControl>
    </VStack>
  );
}

/** Turning on documents (once, for the family) and allowing them on each phone. */
function DocumentsSetting() {
  const sync = useSync();
  const [isBusy, setBusy] = useState(false);
  return (
    <Card padding={3}>
      <VStack gap={3}>
        <Heading level={3}>Documents</Heading>
        {sync.docs === 'ready' && <Text color="secondary">On. Scanned papers and PDFs are locked on the phone, then kept in the family copy. Add them from any entry.</Text>}
        {sync.docs === 'needs-pick' && (
          <>
            <Text color="secondary">The family keeps documents in Google Drive. Allow this phone to open them: Google asks you to select the Potli file once.</Text>
            <Button label="Allow documents on this phone" variant="primary" size="lg" width="100%" onClick={() => sync.allowDocs()} />
          </>
        )}
        {sync.docs === 'off' &&
          (sync.files?.main ? (
            <>
              <Text color="secondary">Keep scanned papers and PDFs with your entries, locked like everything else. Turn this on once for the whole family.</Text>
              <Button label="Turn on documents" variant="primary" size="lg" width="100%" isLoading={isBusy} onClick={() => { setBusy(true); void sync.turnOnDocs().finally(() => setBusy(false)); }} />
            </>
          ) : (
            <Text color="secondary">Not turned on yet. The family member who connected Google Drive can turn on documents in their Settings.</Text>
          ))}
      </VStack>
    </Card>
  );
}

/** The family's name and photo, shared with every family phone. */
function FamilySection() {
  const {profile, saveProfile} = useStore();
  const sync = useSync();
  const [name, setName] = useState(profile?.name ?? '');
  const [photo, setPhoto] = useState<string | undefined>(profile?.photo);
  const [saved, setSaved] = useState(false);
  const changed = name.trim() !== (profile?.name ?? '') || photo !== profile?.photo;
  return (
    <VStack gap={3}>
      <Heading level={2}>Family name and photo</Heading>
      <Text color="secondary">Every family phone shows these, and a new phone sees the name before it joins.</Text>
      <TextInput label="Family name" placeholder="Sharma family" value={name} onChange={v => { setName(v); setSaved(false); }} size="lg" />
      <FamilyPhotoInput name={name} photo={photo} onChange={p => { setPhoto(p); setSaved(false); }} />
      {saved && <Banner status="success" title="Saved. Other family phones get it at their next update." />}
      <Button label="Save family name and photo" variant="primary" size="lg" width="100%" isDisabled={!changed} onClick={() => void saveProfile({name, photo}).then(ok => { setSaved(ok); if (ok && name.trim() !== (profile?.name ?? '')) void sync.renameFolder(name); })} />
    </VStack>
  );
}

function accessLabel(a: DriveAccess): {title: string; detail: string} {
  if (a.kind === 'anyone') return {title: 'Anyone with the link', detail: 'Anyone who gets the link can open the locked copy. Remove this.'};
  if (a.kind === 'other') return {title: 'A group or domain', detail: 'Shared outside one person. Remove it unless you set it up.'};
  const who = a.name && a.name.toLowerCase() !== a.email ? a.email : '';
  if (a.role === 'owner') return {title: a.name || a.email, detail: [who, 'Owner of the copy. Cannot be removed.'].filter(Boolean).join(' · ')};
  return {title: a.name || a.email, detail: [who, a.role === 'reader' || a.role === 'commenter' ? 'Can open it' : 'Can open and update it'].filter(Boolean).join(' · ')};
}

/** Every Google account (or link) that can open the family copy, each with a Remove button. */
function PeopleWithAccess() {
  const sync = useSync();
  const [isBusy, setBusy] = useState(false);
  const [removing, setRemoving] = useState<DriveAccess | null>(null);
  const [message, setMessage] = useState<{ok: boolean; text: string} | null>(null);
  const people = sync.people;
  const confirmRemove = async () => {
    const a = removing;
    if (!a) return;
    setRemoving(null);
    setBusy(true);
    const ok = await sync.removePerson(a);
    setBusy(false);
    const name = accessLabel(a).title;
    setMessage(ok ? {ok: true, text: `${name} can no longer open the family copy.`} : {ok: false, text: `Could not remove ${name}. Only the owner of the copy, or someone who can update it, can remove people. Try again.`});
  };

  return (
    <Card padding={3}>
      <VStack gap={3}>
        <Heading level={3}>Who can open the family copy</Heading>
        <Text color="secondary">Only these Google accounts can open the locked copy in Google Drive. Check this list now and then.</Text>
        {message && <Banner status={message.ok ? 'success' : 'error'} title={message.text} />}
        {sync.peopleProblem && <Banner status="error" title={sync.peopleProblem} />}
        {people === null ? (
          <Button label="Show who has access" size="lg" width="100%" icon={<Icon icon={UsersIcon} />} isLoading={isBusy} onClick={() => void sync.loadPeople(true)} />
        ) : (
          <List hasDividers density="spacious">
            {people.map(a => {
              const l = accessLabel(a);
              return (
                <ListItem
                  key={a.key}
                  itemKey={a.key}
                  label={<Text size="lg" weight="semibold">{l.title}</Text>}
                  description={
                    <VStack gap={1} hAlign="start">
                      <Text type="supporting" color="secondary">{l.detail}</Text>
                      {a.kind !== 'user' && <Badge variant="error" label="Not a family member" />}
                      {a.role !== 'owner' && <Button label="Remove" variant="destructive" size="lg" isLoading={isBusy} onClick={() => setRemoving(a)} />}
                    </VStack>
                  }
                />
              );
            })}
          </List>
        )}
        {people !== null && <Text type="supporting" color="secondary">To change someone's address, share with the new address below, then remove the old one.</Text>}
      </VStack>
      {removing && (
        <AlertDialog
          isOpen
          onOpenChange={o => !o && setRemoving(null)}
          title={`Remove ${accessLabel(removing).title}?`}
          description="They can no longer open the family copy in Google Drive, so their phone stops getting new entries. What is already on their phone stays there."
          actionLabel="Remove"
          cancelLabel="Keep them"
          onAction={() => void confirmRemove()}
        />
      )}
    </Card>
  );
}

function DriveSection() {
  const sync = useSync();
  const [isBusy, setBusy] = useState(false);
  const [email, setEmail] = useState('');
  const [shared, setShared] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const st = sync.status;
  const run = async (f: () => Promise<unknown>) => {
    setBusy(true);
    setProblem(null);
    try {
      await f();
    } finally {
      setBusy(false);
    }
  };

  return (
    <VStack gap={3}>
      <Heading level={2}>Family copy in Google Drive</Heading>
      {sync.googleMessage && <Banner status={sync.googleMessage.ok ? 'success' : 'error'} title={sync.googleMessage.text} />}
      {st.state === 'not-set-up' && <Text color="secondary">Google sign-in for Potli is not set up yet, so everything stays locked on this phone only.</Text>}
      {st.state === 'not-connected' && (
        <>
          <Text color="secondary">Keeps a locked copy in your Google Drive so family phones stay in step. Google cannot read it. Do this once, on one phone, for the whole family.</Text>
          <Text color="secondary">Google opens in this window. After you sign in, Potli comes back and asks for your fingerprint.</Text>
          {problem && <Banner status="error" title={problem} />}
          <Button
            label="Connect Google Drive"
            variant="primary"
            size="lg"
            width="100%"
            icon={<Icon icon={CloudIcon} />}
            isLoading={isBusy}
            onClick={() => run(async () => (await sync.connect().catch(() => false)) || setProblem('Could not connect Google Drive. Please try again.'))}
          />
        </>
      )}
      {(st.state === 'idle' || st.state === 'working' || st.state === 'problem') && (
        <>
          <MetadataList>
            <MetadataListItem label="Status" icon={<Icon icon={CloudIcon} />}>
              <Text size="lg">{st.state === 'working' ? 'Updating…' : st.state === 'problem' ? 'Needs attention' : st.lastSync ? 'Up to date' : 'Connected'}</Text>
            </MetadataListItem>
            <MetadataListItem label="Copy number">
              <Text size="lg">{st.copy}</Text>
            </MetadataListItem>
          </MetadataList>
          {st.state === 'problem' && <Banner status="warning" title={st.message} />}
          <Button label="Update the family copy now" size="lg" width="100%" isLoading={isBusy || st.state === 'working'} onClick={() => run(() => sync.syncNow(true))} />
          <DocumentsSetting />
          <PeopleWithAccess />
          <Card padding={3}>
            <VStack gap={3}>
              <Heading level={3}>Let a family member use the copy</Heading>
              <Text color="secondary">Type their Gmail address. Google sends them an email; then add their phone from Family and phones.</Text>
              <TextInput label="Their Gmail address" type="email" value={email} onChange={setEmail} size="lg" />
              {shared && <Banner status="success" title={`Shared with ${shared}.`} />}
              {problem && <Banner status="error" title={problem} />}
              <Button
                label="Share the family copy"
                size="lg"
                width="100%"
                isDisabled={!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())}
                isLoading={isBusy}
                onClick={() =>
                  run(async () => {
                    if (await sync.shareWith(email)) {
                      setShared(email.trim());
                      setEmail('');
                    } else setProblem('Could not share. Check the address and try again.');
                  })
                }
              />
            </VStack>
          </Card>
        </>
      )}
    </VStack>
  );
}
