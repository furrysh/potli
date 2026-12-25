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
import {ArrowPathIcon, ChevronRightIcon, CloudIcon, DocumentTextIcon, FingerPrintIcon, InformationCircleIcon, SparklesIcon, TrashIcon, UsersIcon} from '@heroicons/react/24/outline';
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
import {CheckForUpdates} from '../components/AppUpdate';
import {dateLocale, homeOf, switchLanguages, t, useLanguage} from '../i18n';
import {LanguagePicker} from '../components/LanguagePicker';
import {FamiliesOnThisPhone} from '../components/FamilySwitch';
import {hasSeveralFamilies} from '../vault/families';
import {Fold} from '../components/Fold';
import {useToast} from '../components/useMessage';

declare const __BUILD_ID__: string;

export function Settings() {
  const nav = useNav();
  const {items, members, devices, me, saveItem, moveToBin, profile, recovery} = useStore();
  const [isAddingExamples, setAddingExamples] = useState(false);
  const needsInstall = useNeedsInstall();
  const binCount = items.filter(i => i.inBin).length;
  const examples = items.filter(i => i.id.startsWith('example-') && !i.inBin);
  const phones = devices.length;
  // The family's home language and English (Kshitij, 14 Dec); changed in Family and phones.
  const langs = switchLanguages(homeOf(profile), useLanguage());
  const several = hasSeveralFamilies();
  // The second backup needs the family copy in Google Drive first.
  const syncState = useSync().status.state;
  const hasBackupFile = syncState === 'idle' || syncState === 'working' || syncState === 'problem';

  const addExamples = async () => {
    setAddingExamples(true);
    for (const ex of exampleItems(me)) if (!items.some(i => i.id === ex.id)) await saveItem(ex);
    setAddingExamples(false);
  };

  return (
    <Screen title={t('Settings')}>
      {needsInstall && (
        <Card padding={4}>
          <InstallSteps level={2} />
        </Card>
      )}

      <SwitchToBackupCard />

      <Card padding={4}>
        <VStack gap={3}>
          <Heading level={2}>{t('Language')}</Heading>
          {langs.length > 1 ? (
            <LanguagePicker langs={langs} />
          ) : (
            <>
              <Text color="secondary">{t('Potli is in English. Your family can add its own language in Family and phones.')}</Text>
              <Button label={t('Choose the family’s language')} size="lg" width="100%" onClick={() => nav.go({name: 'family'})} />
            </>
          )}
        </VStack>
      </Card>

      <Card padding={4}>
        <FingerprintSwitch />
      </Card>

      <List density="spacious">
        <ListItem
          startContent={<Icon icon={UsersIcon} size="lg" />}
          label={<Text size="lg" weight="semibold">{t('Family and phones')}</Text>}
          description={`${members.length === 1 ? t('1 person') : t('{n} people', {n: members.length})}, ${phones === 1 ? t('1 phone') : t('{n} phones', {n: phones})}`}
          endContent={<Icon icon={ChevronRightIcon} />}
          onClick={() => nav.go({name: 'family'})}
        />
        <ListItem
          startContent={<Icon icon={TrashIcon} size="lg" />}
          label={<Text size="lg" weight="semibold">{t('Bin')}</Text>}
          description={binCount ? t('{binCount} deleted, kept for 30 days', {binCount}) : t('Empty')}
          endContent={<Icon icon={ChevronRightIcon} />}
          onClick={() => nav.go({name: 'bin'})}
        />
        <ListItem
          startContent={<Icon icon={DocumentTextIcon} size="lg" />}
          label={<Text size="lg" weight="semibold">{t('Family recovery sheet')}</Text>}
          description={recovery ? t('Made on {date}', {date: new Date(recovery.madeAt).toLocaleDateString(dateLocale(), {day: 'numeric', month: 'short', year: 'numeric'})}) : t('Not made yet')}
          endContent={<Icon icon={ChevronRightIcon} />}
          onClick={() => nav.go({name: 'recoverySheet'})}
        />
        <ListItem
          startContent={<Icon icon={InformationCircleIcon} size="lg" />}
          label={<Text size="lg" weight="semibold">{t('About Potli')}</Text>}
          description={t('Need help setting up?')}
          endContent={<Icon icon={ChevronRightIcon} />}
          onClick={() => nav.go({name: 'about'})}
        />
      </List>

      <Card padding={4}>
        <BackupSection count={items.filter(i => !i.inBin).length} />
      </Card>

      {/* In use on this phone, so it stays up front; with one family it waits in Advanced settings. */}
      {several && <FamiliesOnThisPhone openName={profile?.name ?? ''} />}

      <Card padding={4}>
        <Fold
          label={t('Advanced settings')}
          trigger={
            <VStack gap={1} hAlign="start">
              <Heading level={2}>{t('Advanced settings')}</Heading>
              <Text color="secondary">{hasBackupFile ? t('Second backup, examples, other families, version and erasing Potli') : t('Examples, other families, version and erasing Potli')}</Text>
            </VStack>
          }
        >
          <VStack gap={4}>
            {hasBackupFile && <SecondBackup />}

            {hasBackupFile && <Divider />}
            <VStack gap={3}>
              <Heading level={3}>{t('Try Potli with examples')}</Heading>
              <Text color="secondary">{t('Adds made-up cards, logins, accounts and policies so you can see how Potli works. Never type real PINs in this test version.')}</Text>
              <Button label={t('Add made-up examples')} size="lg" width="100%" icon={<Icon icon={SparklesIcon} />} isLoading={isAddingExamples} onClick={addExamples} />
              {examples.length > 0 && <Button label={t('Move the {length} examples to the Bin', {length: examples.length})} variant="ghost" size="lg" width="100%" onClick={() => examples.forEach(e => moveToBin(e.id))} />}
            </VStack>

            {!several && (
              <>
                <Divider />
                <FamiliesOnThisPhone openName={profile?.name ?? ''} isInCard />
              </>
            )}

            <Divider />
            <VStack gap={3}>
              <Heading level={3}>{t('Updates and version')}</Heading>
              <CheckForUpdates />
              <MetadataList>
                <MetadataListItem label={t('Version')}>
                  <Text size="lg">{t('{APP_VERSION} (test version)', {APP_VERSION})}</Text>
                </MetadataListItem>
                <MetadataListItem label={t('Fingerprint')}>
                  <Text size="lg" hasTabularNumbers>{__BUILD_ID__}</Text>
                </MetadataListItem>
              </MetadataList>
              <Text type="supporting" color="secondary">{t('The fingerprint lets anyone check this copy of Potli is the published one.')}</Text>
            </VStack>

            <Divider />
            <EraseSection />
          </VStack>
        </Fold>
      </Card>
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
      if (!r.ok) setNote(r.reason === 'cancelled' ? t('Fingerprint was cancelled. You can try again.') : t('This phone or browser cannot use fingerprint unlock for Potli.'));
    } else await v.vault.removePasskey();
    await v.refresh();
    setBusy(false);
  };

  return (
    <VStack gap={2}>
      <Heading level={2}>{t('Unlock')}</Heading>
      <Switch
        label={t('Fingerprint or face unlock')}
        labelIcon={FingerPrintIcon}
        description={v.hasPasskey ? t('On. Potli opens with your fingerprint or face. Your password still works too.') : t('Off. Potli asks for your password each time.')}
        value={v.hasPasskey}
        isLoading={busy}
        isDisabled={!can && !v.hasPasskey}
        disabledMessage={!can && !v.hasPasskey ? t('This phone or browser cannot use fingerprint unlock for Potli.') : undefined}
        labelPosition="start"
        labelSpacing="spread"
        width="100%"
        onChange={on => void change(on)}
      />
      {!can && !v.hasPasskey && <Text type="supporting" color="secondary">{t('This phone or browser cannot use fingerprint unlock for Potli.')}</Text>}
      {note && <Banner status="info" title={note} />}
    </VStack>
  );
}

function when(ms: number): string {
  const d = new Date(ms);
  const today = new Date().toDateString() === d.toDateString();
  const time = d.toLocaleTimeString(dateLocale(), {hour: 'numeric', minute: '2-digit'});
  return today ? t('today at {time}', {time}) : t('{day} at {time}', {day: d.toLocaleDateString(dateLocale(), {day: 'numeric', month: 'short'}), time});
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
      <Heading level={2}>{t('Backup in Google Drive')}</Heading>
      {(st.state === 'idle' || st.state === 'working') && !sync.googleMessage?.ok && (
        <HStack>
          <Badge variant="success" label={t('Connected')} />
        </HStack>
      )}
      {sync.googleMessage && <Banner status={sync.googleMessage.ok ? 'success' : 'error'} title={sync.googleMessage.text} />}
      {st.state === 'not-set-up' && <Text color="secondary">{t('Google sign-in for Potli is not set up yet, so everything stays locked on this phone only.')}</Text>}
      {st.state === 'not-connected' && (
        <>
          <Text color="secondary">{t('Keeps a locked backup in your Google Drive so family phones stay in step. Google cannot read it. Do this once, on one phone, for the whole family.')}</Text>
          {problem && <Banner status="error" title={problem} />}
          <Button
            label={t('Connect Google Drive')}
            variant="primary"
            size="lg"
            width="100%"
            icon={<Icon icon={CloudIcon} />}
            isLoading={isBusy}
            onClick={() => run(async () => (await sync.connect().catch(() => false)) || setProblem(t('Could not connect Google Drive. Please try again.')))}
          />
        </>
      )}
      {(st.state === 'idle' || st.state === 'working' || st.state === 'problem') && (
        <>
          <Text size="lg" weight="semibold">
            {st.state === 'working' ? t('Updating…') : count === 1 ? t('1 entry backed up') : t('{count} entries backed up', {count})}
          </Text>
          {st.state !== 'working' && sync.backupNo && <Text size="lg">{t('Backup no. {backupNo}', {backupNo: sync.backupNo})}</Text>}
          {st.state !== 'working' && <Text color="secondary">{'lastSync' in st && st.lastSync ? t('Last updated {n}', {n: when(st.lastSync)}) : t('Not updated yet on this phone')}</Text>}
          {st.state === 'problem' && <Banner status="warning" title={st.message} />}
          {st.state !== 'working' && sync.waitingChanges > 0 && <Banner status="info" title={sync.waitingChanges === 1 ? t('1 change is not yet saved to Google Drive') : t('{n} changes are not yet saved to Google Drive', {n: sync.waitingChanges})} description={t('Press Sync now. Other family phones see it once it is there.')} />}
          {st.state !== 'working' && sync.waitingDocs > 0 && <Banner status="info" title={sync.waitingDocs === 1 ? t('1 document is waiting to go to Google Drive') : t('{n} documents are waiting to go to Google Drive', {n: sync.waitingDocs})} description={t('Press Sync now. Other family phones see it once it is there.')} />}
          <Button label={t('Sync now')} size="lg" width="100%" icon={<Icon icon={ArrowPathIcon} />} isLoading={isBusy || st.state === 'working'} onClick={() => run(() => sync.syncNow(true))} />
        </>
      )}
    </VStack>
  );
}

/**
 * Settings keeps only what a parent needs up front (Kshitij, 25 Dec: "keeping only
 * important settings upfront"); the rest waits in Advanced settings, closed. One
 * exception: if the family copy can't be reached, the switch to the second backup
 * shows at the top, so nobody has to hunt for it.
 */
function SwitchToBackupCard() {
  const sync = useSync();
  const st = sync.status.state;
  if (st !== 'idle' && st !== 'working' && st !== 'problem') return null;
  if (!sync.mainLost || !sync.backup) return null;
  return (
    <Card padding={4}>
      <SwitchToBackup />
    </Card>
  );
}

/**
 * A second copy of the family file in another member's Google Drive, so the
 * family loses nothing if the first Google account is lost (Kshitij, 9 Dec).
 */
function SecondBackup() {
  const sync = useSync();
  const [isBusy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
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
          ? t('This Google account already holds the family copy. The second backup must be in another member’s Google account.')
          : t('Could not make the second backup. Check the internet and try again.'),
    );
  };

  return (
    <VStack gap={3}>
      <Heading level={3}>{t('Second backup')}</Heading>
      {b ? (
        <Text>{t('{n}. Copied {n2}. If the first Google account is ever lost, the family switches to it and nothing is lost.', {n: sync.keepsBackup ? t('In your Google Drive, kept up to date from this phone') : t('In {by}’s Google Drive', {by: b.by}), n2: when(Date.parse(b.at))})}</Text>
      ) : ownsMain ? (
        <Text>{t('The family copy is in your Google Drive. The second backup starts by itself on the next family phone that uses another Google account, so losing one account loses nothing.')}</Text>
      ) : (
        <>
          <Text>{t('The family copy is in one Google account. Keep a second copy in your Google Drive, so losing one account loses nothing. It is locked the same way.')}</Text>
          <Button label={t('Keep a second backup')} size="lg" width="100%" icon={<Icon icon={CloudIcon} />} isLoading={isBusy} onClick={() => void start()} />
        </>
      )}
      {sync.keepsBackup && sync.backupCheck && (
        <Text color="secondary">
          {sync.backupCheck.ok
            ? t('Checked {when}: it opens. Potli checks it by itself every month.', {when: when(sync.backupCheck.at)})
            : t('Checked {when}: it did not open. Potli tries again every day.', {when: when(sync.backupCheck.at)})}
        </Text>
      )}
      {message && <Banner status="error" title={message} />}
    </VStack>
  );
}

/** Shown only when the family copy can't be reached and a second backup exists. */
function SwitchToBackup() {
  const sync = useSync();
  const showToast = useToast();
  const [isAsking, setAsking] = useState(false);
  const b = sync.backup;
  if (!b) return null;
  return (
    <VStack gap={3}>
      <Heading level={2}>{t('Second backup')}</Heading>
      <Banner status="error" title={t('The family copy in Google Drive cannot be reached.')} description={sync.keepsBackup ? t('If its Google account is lost or closed, switch to the second backup in your Google Drive.') : t('If its Google account is lost or closed, switch to the second backup in {name}’s Google Drive.', {name: b.by})} />
      <Text color="secondary">{t('If it stays out of reach for 3 days, Potli moves the family to the second backup by itself.')}</Text>
      <Button label={t('Switch to the second backup')} variant="primary" size="lg" width="100%" onClick={() => setAsking(true)} />
      <AlertDialog
        isOpen={isAsking}
        onOpenChange={setAsking}
        title={t('Switch to the second backup?')}
        description={t('Only do this if the Google account with the family copy is lost or closed. Every family phone needs to switch too: Potli shows them the same button.')}
        actionLabel={t('Switch')}
        cancelLabel={t('Not now')}
        onAction={() => {
          setAsking(false);
          void sync.switchToBackup().then(ok => ok && showToast({body: t('Switched. The second backup is now the family copy.')}));
        }}
      />
    </VStack>
  );
}

/** Erase: kept apart, in red, and asks the person to type ERASE so it never happens by a slip. */
function EraseSection() {
  const v = useVault();
  const sync = useSync();
  const [isErasing, setErasing] = useState(false);
  // Changes that could not be sent first; the person then chooses to wait or erase anyway.
  const [unsent, setUnsent] = useState(0);
  // First send anything not yet in the family copy (a delete just made, say), then a signed note
  // so the other phones take this one off the family's list, then erase.
  const eraseNow = async () => {
    setErasing(true);
    if (sync.files && !unsent) {
      await Promise.race([sync.syncNow(false).catch(() => null), new Promise(r => setTimeout(r, 15_000))]);
      const left = await sync.countWaiting().catch(() => 0);
      if (left > 0) {
        setUnsent(left);
        setErasing(false);
        return;
      }
    }
    await sync.leave().catch(() => undefined);
    await v.erase();
  };
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState('');
  const ready = typed.trim().toUpperCase() === 'ERASE';
  const cancel = () => {
    setOpen(false);
    setTyped('');
    setUnsent(0);
  };
  return (
    <VStack gap={3}>
      <Heading level={3}>{t('Erase Potli from this phone')}</Heading>
      <Text color="secondary">{t('Removes everything Potli keeps on this phone, for good, and takes this phone off the family\'s list. The family\'s backup in Google Drive stays, and a family member can add this phone again.')}</Text>
      {hasSeveralFamilies() && <Text weight="semibold">{t('Only this family is erased. The other family Potlis on this phone stay.')}</Text>}
      {!open ? (
        <Button label={t('Erase Potli from this phone…')} variant="destructive" size="lg" width="100%" onClick={() => setOpen(true)} />
      ) : (
        <>
          {unsent > 0 && (
            <Banner
              status="warning"
              title={unsent === 1 ? t('1 change from this phone could not be saved to Google Drive') : t('{unsent} changes from this phone could not be saved to Google Drive', {unsent})}
              description={t('If you erase now, the other family phones will not get it. Connect to the internet and press Sync now under Backup in Google Drive, then erase.')}
            />
          )}
          <TextInput label={t('To be sure, type ERASE')} value={typed} onChange={setTyped} size="lg" hasAutoFocus />
          <Button label={unsent > 0 ? t('Erase anyway') : t('Erase everything now')} variant="destructive" size="lg" width="100%" isDisabled={!ready} isLoading={isErasing} onClick={() => void eraseNow()} />
          <Button label={t('Cancel, keep Potli')} size="lg" width="100%" onClick={cancel} />
        </>
      )}
    </VStack>
  );
}
