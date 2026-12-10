import {Card} from '@astryxdesign/core/Card';
import {useState} from 'react';
import {VStack} from '@astryxdesign/core/VStack';
import {HStack} from '@astryxdesign/core/HStack';
import {Badge} from '@astryxdesign/core/Badge';
import {Heading} from '@astryxdesign/core/Heading';
import {Text} from '@astryxdesign/core/Text';
import {Button} from '@astryxdesign/core/Button';
import {Banner} from '@astryxdesign/core/Banner';
import {Icon} from '@astryxdesign/core/Icon';
import {Switch} from '@astryxdesign/core/Switch';
import {TextInput} from '@astryxdesign/core/TextInput';
import {List, ListItem} from '@astryxdesign/core/List';
import {MetadataList, MetadataListItem} from '@astryxdesign/core/MetadataList';
import {AlertDialog} from '@astryxdesign/core/AlertDialog';
import {Divider} from '@astryxdesign/core/Divider';
import {ArrowPathIcon, ChevronRightIcon, CloudIcon, FingerPrintIcon, InformationCircleIcon, SparklesIcon, TrashIcon, UsersIcon} from '@heroicons/react/24/outline';
import {memberName} from '../app/family';
import {useSync} from '../app/sync';
import {Screen} from '../components/Screen';
import {useNav} from '../app/nav';
import {useStore} from '../app/store';
import {useVault} from '../app/vault';
import {exampleItems} from '../data/examples';
import {passkeysAvailable} from '../crypto/passkey';
import {InstallSteps, useNeedsInstall} from '../components/InstallSteps';
import {APP_VERSION} from '../app/version';

declare const __BUILD_ID__: string;

export function Settings() {
  const nav = useNav();
  const {items, members, devices, me, saveItem, moveToBin} = useStore();
  const [isAddingExamples, setAddingExamples] = useState(false);
  const needsInstall = useNeedsInstall();
  const binCount = items.filter(i => i.inBin).length;
  const examples = items.filter(i => i.id.startsWith('example-') && !i.inBin);
  const phones = devices.length;

  const addExamples = async () => {
    setAddingExamples(true);
    for (const ex of exampleItems(me)) if (!items.some(i => i.id === ex.id)) await saveItem(ex);
    setAddingExamples(false);
  };

  return (
    <Screen title="Settings">
      {needsInstall && (
        <Card padding={4}>
          <InstallSteps level={2} />
        </Card>
      )}

      <Card padding={4}>
        <FingerprintSwitch />
      </Card>

      <List density="spacious">
        <ListItem
          startContent={<Icon icon={UsersIcon} size="lg" />}
          label={<Text size="lg" weight="semibold">Family and phones</Text>}
          description={`${members.length} ${members.length === 1 ? 'person' : 'people'}, ${phones} ${phones === 1 ? 'phone' : 'phones'}`}
          endContent={<Icon icon={ChevronRightIcon} />}
          onClick={() => nav.go({name: 'family'})}
        />
        <ListItem
          startContent={<Icon icon={TrashIcon} size="lg" />}
          label={<Text size="lg" weight="semibold">Bin</Text>}
          description={binCount ? `${binCount} deleted, kept for 30 days` : 'Empty'}
          endContent={<Icon icon={ChevronRightIcon} />}
          onClick={() => nav.go({name: 'bin'})}
        />
      </List>

      <Card padding={4}>
        <BackupSection count={items.filter(i => !i.inBin).length} />
      </Card>

      <Card padding={4}>
        <VStack gap={3}>
          <Heading level={2}>Try Potli with examples</Heading>
          <Text color="secondary">Adds made-up cards, logins, accounts and policies so you can see how Potli works. Never type real PINs in this test version.</Text>
          <Button label="Add made-up examples" size="lg" width="100%" icon={<Icon icon={SparklesIcon} />} isLoading={isAddingExamples} onClick={addExamples} />
          {examples.length > 0 && <Button label={`Move the ${examples.length} examples to the Bin`} variant="ghost" size="lg" width="100%" onClick={() => examples.forEach(e => moveToBin(e.id))} />}
        </VStack>
      </Card>

      <Card padding={4}>
        <VStack gap={3}>
          <Heading level={2}>About Potli</Heading>
          <MetadataList>
            <MetadataListItem label="Version">
              <Text size="lg">{APP_VERSION} (test version)</Text>
            </MetadataListItem>
            <MetadataListItem label="Fingerprint">
              <Text size="lg" hasTabularNumbers>{__BUILD_ID__}</Text>
            </MetadataListItem>
          </MetadataList>
          <Text type="supporting" color="secondary">The fingerprint lets anyone check this copy of Potli is the published one.</Text>
          <Button label="More about Potli" size="lg" width="100%" icon={<Icon icon={InformationCircleIcon} />} onClick={() => nav.go({name: 'about'})} />
        </VStack>
      </Card>

      <EraseSection />
    </Screen>
  );
}

/** Fingerprint or face unlock: one switch, on or off. */
function FingerprintSwitch() {
  const v = useVault();
  const {me} = useStore();
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const can = passkeysAvailable();

  const change = async (on: boolean) => {
    if (!v.session || !v.vault) return;
    setBusy(true);
    setNote(null);
    if (on) {
      const r = await v.session.addPasskey(v.vault, memberName(me));
      if (!r.ok) setNote(r.reason === 'cancelled' ? 'Fingerprint was cancelled. You can try again.' : 'This phone or browser cannot use fingerprint unlock for Potli.');
    } else await v.vault.removePasskey();
    await v.refresh();
    setBusy(false);
  };

  return (
    <VStack gap={2}>
      <Heading level={2}>Unlock</Heading>
      <Switch
        label="Fingerprint or face unlock"
        labelIcon={FingerPrintIcon}
        description={v.hasPasskey ? 'On. Potli opens with your fingerprint or face. Your password still works too.' : 'Off. Potli asks for your password each time.'}
        value={v.hasPasskey}
        isLoading={busy}
        isDisabled={!can && !v.hasPasskey}
        disabledMessage={!can && !v.hasPasskey ? 'This phone or browser cannot use fingerprint unlock for Potli.' : undefined}
        labelPosition="start"
        labelSpacing="spread"
        width="100%"
        onChange={on => void change(on)}
      />
      {!can && !v.hasPasskey && <Text type="supporting" color="secondary">This phone or browser cannot use fingerprint unlock for Potli.</Text>}
      {note && <Banner status="info" title={note} />}
    </VStack>
  );
}

function when(ms: number): string {
  const d = new Date(ms);
  const today = new Date().toDateString() === d.toDateString();
  const time = d.toLocaleTimeString(undefined, {hour: 'numeric', minute: '2-digit'});
  return today ? `today at ${time}` : `${d.toLocaleDateString(undefined, {day: 'numeric', month: 'short'})} at ${time}`;
}

/** Google Drive backup: how many entries are in it, when it was last updated, and Sync now. */
function BackupSection({count}: {count: number}) {
  const sync = useSync();
  const [isBusy, setBusy] = useState(false);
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
      <Heading level={2}>Backup in Google Drive</Heading>
      {(st.state === 'idle' || st.state === 'working') && !sync.googleMessage?.ok && (
        <HStack>
          <Badge variant="success" label="Connected" />
        </HStack>
      )}
      {sync.googleMessage && <Banner status={sync.googleMessage.ok ? 'success' : 'error'} title={sync.googleMessage.text} />}
      {st.state === 'not-set-up' && <Text color="secondary">Google sign-in for Potli is not set up yet, so everything stays locked on this phone only.</Text>}
      {st.state === 'not-connected' && (
        <>
          <Text color="secondary">Keeps a locked backup in your Google Drive so family phones stay in step. Google cannot read it. Do this once, on one phone, for the whole family.</Text>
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
          <Text size="lg" weight="semibold">
            {st.state === 'working' ? 'Updating…' : `${count} ${count === 1 ? 'entry' : 'entries'} backed up`}
          </Text>
          {st.state !== 'working' && sync.backupNo && <Text size="lg">Backup no. {sync.backupNo}</Text>}
          {st.state !== 'working' && <Text color="secondary">{'lastSync' in st && st.lastSync ? `Last updated ${when(st.lastSync)}` : 'Not updated yet on this phone'}</Text>}
          {st.state === 'problem' && <Banner status="warning" title={st.message} />}
          {st.state !== 'working' && sync.waitingDocs > 0 && <Banner status="info" title={`${sync.waitingDocs} ${sync.waitingDocs === 1 ? 'document is' : 'documents are'} waiting to go to Google Drive`} description="Press Sync now. Other family phones see it once it is there." />}
          <Button label="Sync now" size="lg" width="100%" icon={<Icon icon={ArrowPathIcon} />} isLoading={isBusy || st.state === 'working'} onClick={() => run(() => sync.syncNow(true))} />
          <SecondBackup />
          <OldFiles />
        </>
      )}
    </VStack>
  );
}

/**
 * A second copy of the family file in another member's Google Drive, so the
 * family loses nothing if the first Google account is lost (Kshitij, 9 Dec).
 */
function SecondBackup() {
  const sync = useSync();
  const [isBusy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ok: boolean; text: string} | null>(null);
  const [isAsking, setAsking] = useState(false);
  const b = sync.backup;
  const ownsMain = !!sync.files?.folder;

  const start = async () => {
    setBusy(true);
    setMessage(null);
    const r = await sync.keepBackup();
    setBusy(false);
    setMessage(
      r === 'ok'
        ? null
        : r === 'same-account'
          ? {ok: false, text: 'This Google account already holds the family copy. The second backup must be in another member’s Google account.'}
          : {ok: false, text: 'Could not make the second backup. Check the internet and try again.'},
    );
  };

  return (
    <VStack gap={3}>
      <Divider />
      <VStack gap={3}>
        <Heading level={3}>Second backup</Heading>
        {b ? (
          <Text>{`${sync.keepsBackup ? 'In your Google Drive, kept up to date from this phone' : `In ${b.by}’s Google Drive`}. Copied ${when(Date.parse(b.at))}. If the first Google account is ever lost, the family switches to it and nothing is lost.`}</Text>
        ) : ownsMain ? (
          <Text>The family copy is in your Google Drive. Ask another family member to open Settings on their phone and tap “Keep a second backup”, so losing one Google account loses nothing.</Text>
        ) : (
          <>
            <Text>The family copy is in one Google account. Keep a second copy in your Google Drive, so losing one account loses nothing. It is locked the same way.</Text>
            <Button label="Keep a second backup" size="lg" width="100%" icon={<Icon icon={CloudIcon} />} isLoading={isBusy} onClick={() => void start()} />
          </>
        )}
        {message && <Banner status={message.ok ? 'success' : 'error'} title={message.text} />}
        {sync.mainLost && b && (
          <>
            <Banner status="error" title="The family copy in Google Drive cannot be reached." description={`If its Google account is lost or closed, switch to the second backup in ${sync.keepsBackup ? 'your' : `${b.by}’s`} Google Drive.`} />
            <Button label="Switch to the second backup" variant="primary" size="lg" width="100%" onClick={() => setAsking(true)} />
          </>
        )}
        <AlertDialog
          isOpen={isAsking}
          onOpenChange={setAsking}
          title="Switch to the second backup?"
          description="Only do this if the Google account with the family copy is lost or closed. Every family phone needs to switch too: Potli shows them the same button."
          actionLabel="Switch"
          cancelLabel="Not now"
          onAction={() => {
            setAsking(false);
            void sync.switchToBackup().then(ok => ok && setMessage({ok: true, text: 'Switched. The second backup is now the family copy.'}));
          }}
        />
      </VStack>
    </VStack>
  );
}

/** Potli folders left in Drive from earlier tries, moved to the Drive bin in one go. */
function OldFiles() {
  const sync = useSync();
  const [isBusy, setBusy] = useState(false);
  const [asking, setAsking] = useState(false);
  const [done, setDone] = useState<boolean | null>(null);
  const old = sync.oldFiles;
  if (!sync.files?.main) return null;
  return (
    <VStack gap={2}>
      {old === null ? (
        <Button label="Look for old Potli files in Drive" variant="ghost" size="lg" width="100%" isLoading={isBusy} onClick={() => { setBusy(true); setDone(null); void sync.findOldFiles().finally(() => setBusy(false)); }} />
      ) : old.length === 0 ? (
        <Text color="secondary">{done ? 'Done. The old files are in the Drive bin; Google empties it after 30 days.' : 'Google Drive holds only the family file. Nothing else to tidy.'}</Text>
      ) : (
        <>
          <Text color="secondary">
            Found {old.length} old Potli {old.length === 1 ? 'item' : 'items'} from earlier tries: {old.slice(0, 4).map(o => o.name).join(', ')}
            {old.length > 4 ? ', …' : ''}. The family file stays.
          </Text>
          {done === false && <Banner status="error" title="Some could not be moved. Try again." />}
          <Button label={`Move ${old.length} old ${old.length === 1 ? 'item' : 'items'} to the Drive bin`} size="lg" width="100%" isLoading={isBusy} onClick={() => setAsking(true)} />
        </>
      )}
      {asking && old && (
        <AlertDialog
          isOpen
          onOpenChange={o => !o && setAsking(false)}
          title="Move the old Potli files to the Drive bin?"
          description={`${old.map(o => o.name).join(', ')}. Your family's file stays. Google keeps the bin for 30 days.`}
          actionLabel="Move to bin"
          cancelLabel="Keep them"
          onAction={() => {
            setAsking(false);
            setBusy(true);
            void sync
              .clearOldFiles()
              .then(setDone)
              .finally(() => setBusy(false));
          }}
        />
      )}
    </VStack>
  );
}

/** Erase: kept apart, in red, and asks the person to type ERASE so it never happens by a slip. */
function EraseSection() {
  const v = useVault();
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState('');
  const ready = typed.trim().toUpperCase() === 'ERASE';
  return (
    <Card padding={4}>
      <VStack gap={3}>
        <Heading level={2}>Erase Potli from this phone</Heading>
        <Text color="secondary">Removes everything Potli keeps on this phone, for good. The family's backup in Google Drive stays, and a family member can add this phone again.</Text>
        {!open ? (
          <Button label="Erase Potli from this phone…" variant="destructive" size="lg" width="100%" onClick={() => setOpen(true)} />
        ) : (
          <>
            <TextInput label="To be sure, type ERASE" value={typed} onChange={setTyped} size="lg" hasAutoFocus />
            <Button label="Erase everything now" variant="destructive" size="lg" width="100%" isDisabled={!ready} onClick={() => void v.erase()} />
            <Button label="Cancel, keep Potli" size="lg" width="100%" onClick={() => { setOpen(false); setTyped(''); }} />
          </>
        )}
      </VStack>
    </Card>
  );
}
