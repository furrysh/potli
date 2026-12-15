import {Badge} from '@astryxdesign/core/Badge';
import {HStack} from '@astryxdesign/core/HStack';
import {Card} from '@astryxdesign/core/Card';
import {useEffect, useMemo, useRef, useState} from 'react';
import {VStack} from '@astryxdesign/core/VStack';
import {Heading} from '@astryxdesign/core/Heading';
import {Text} from '@astryxdesign/core/Text';
import {Button} from '@astryxdesign/core/Button';
import {Banner} from '@astryxdesign/core/Banner';
import {Avatar} from '@astryxdesign/core/Avatar';
import {Icon} from '@astryxdesign/core/Icon';
import {TextInput} from '@astryxdesign/core/TextInput';
import {List, ListItem} from '@astryxdesign/core/List';
import {Fold} from '../components/Fold';
import {AlertDialog} from '@astryxdesign/core/AlertDialog';
import {Dialog} from '@astryxdesign/core/Dialog';
import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {createSwipe} from '@astryxdesign/core/Swipe';
import {DevicePhoneMobileIcon, EnvelopeIcon, PlusIcon, TrashIcon, ShieldCheckIcon, ShieldExclamationIcon, ExclamationTriangleIcon, UserPlusIcon, UsersIcon} from '@heroicons/react/24/outline';
import {Screen} from '../components/Screen';
import {FamilyPhotoInput} from '../components/FamilyPhotoInput';
import {useStore} from '../app/store';
import {useNav} from '../app/nav';
import {useSync} from '../app/sync';
import {memberName} from '../app/family';
import type {DriveAccess} from '../google/drive';
import type {ActiveDevice} from '../logic/deviceLog';
import type {Member} from '../logic/types';
import {dateLocale, homeOf, LANGS, setLanguage, t, type Lang} from '../i18n';
import {LanguageChooser} from '../components/LanguagePicker';

function when(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString(dateLocale(), {day: 'numeric', month: 'short', year: 'numeric'});
}

function newMemberId(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(9)), b => b.toString(16).padStart(2, '0')).join('');
}

const QUIET_DAYS = 30;
const AUTO_CLOSE_MS = 60_000;
const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

/** When a phone last updated the family copy, and whether it has gone quiet. */
function inTouch(seen: string | undefined): {text: string; quiet: boolean} {
  if (!seen) return {text: t('Not in touch since this version'), quiet: false};
  const days = Math.floor((Date.now() - Date.parse(seen)) / 86_400_000);
  if (days < 1) return {text: t('In touch today'), quiet: false};
  return {text: t('Last in touch {n}', {n: when(seen)}), quiet: days >= QUIET_DAYS};
}

export function Family() {
  const {members, items, devices, deviceLog, logProblem, me, thisDeviceId, saveMembers, reload} = useStore();
  const sync = useSync();
  const [isAdding, setAdding] = useState(false);
  const nav = useNav();
  const [name, setName] = useState('');
  const [relation, setRelation] = useState('');
  const [removing, setRemoving] = useState<ActiveDevice | null>(null);
  const [removed, setRemoved] = useState<{ok: boolean; text: string} | null>(null);
  // Who just left the family: their Google account comes off the backup too (security audit finding 3).
  // Potli does it by itself (Kshitij, 15 Dec: take options away); it asks only when it cannot tell which address is theirs.
  const [driveFor, setDriveFor] = useState<string | null>(null);
  const [driveGone, setDriveGone] = useState<string | null>(null);
  const takeOffGoogle = async (name: string, gone: ActiveDevice[]) => {
    const r = await sync.removeGoogleOf(gone);
    if (r === 'removed') setDriveGone(t('{name} can no longer open the family backup in Google Drive either.', {name}));
    if (r !== 'ask') return;
    if (sync.people === null) void sync.loadPeople(false);
    setDriveFor(name);
  };

  const addManaged = async () => {
    if (!name.trim()) return;
    if (await saveMembers([...members, {id: newMemberId(), name: name.trim(), relation: relation.trim(), caretakerId: me}])) {
      setName('');
      setRelation('');
      setAdding(false);
    }
  };

  // Swipe a phone's row to the left to remove it (like every delete in Potli): the only way, kept out of sight on purpose (Kshitij, 9-10 Dec).
  // This phone's own row never gets the swipe.
  // A new id closes a row left open after the question is answered.
  const [swipeRound, setSwipeRound] = useState(0);
  const swipe = useMemo(
    () =>
      createSwipe({
        trailing: [{id: `remove-${swipeRound}`, label: 'Remove', icon: <Icon icon={TrashIcon} />, variant: 'destructive', onActivate: ({itemKey}) => setRemoving(devices.find(d => d.deviceId === itemKey) ?? null)}],
      }),
    [devices, swipeRound],
  );
  const closeRemove = () => {
    setRemoving(null);
    setSwipeRound(n => n + 1);
  };

  /**
   * Takes a person off the family list (Kshitij, 10 Dec: a typo made a second person).
   * They stay in the saved list as someone who left, so their entries keep their name,
   * and the same name joining again brings them back. Anyone they looked after moves to you.
   */
  const leave = async (who: string) => {
    const ok = await saveMembers(members.map(m => (m.id === who ? {...m, leftAt: new Date().toISOString()} : m.caretakerId === who ? {...m, caretakerId: me} : m)));
    // Removing the phones re-reads the family in the background; read again so the list is current.
    await reload();
    return ok;
  };

  const removePhone = async (d: ActiveDevice) => {
    closeRemove();
    const ok = await sync.removePhone(d.deviceId);
    const left = devices.filter(x => x.memberId === d.memberId && x.deviceId !== d.deviceId).length;
    // Their last phone gone: their name goes from the list too (Kshitij, 10 Dec). Not someone without a phone, never you.
    const person = members.find(m => m.id === d.memberId);
    const goes = ok && !left && !!person && person.id !== me && !person.caretakerId;
    if (goes) await leave(person.id);
    setDriveGone(null);
    setRemoved(
      ok
        ? {ok: true, text: goes ? t('{deviceName} is out of the family, and so is {name}, who has no other phone.', {deviceName: d.deviceName, name: person.name}) : t('{deviceName} is out of the family.', {deviceName: d.deviceName})}
        : {ok: false, text: t('Could not remove {deviceName}. Try again.', {deviceName: d.deviceName})},
    );
    if (goes) await takeOffGoogle(person.name, [d]);
  };

  // Swipe a person's name to the left to take them off the list, with all their phones.
  const [leaving, setLeaving] = useState<Member | null>(null);
  const [personRound, setPersonRound] = useState(0);
  const personSwipe = useMemo(
    () =>
      createSwipe({
        trailing: [{id: `remove-person-${personRound}`, label: 'Remove', icon: <Icon icon={TrashIcon} />, variant: 'destructive', onActivate: ({itemKey}) => setLeaving(members.find(m => m.id === itemKey) ?? null)}],
      }),
    [members, personRound],
  );
  const closeLeaving = () => {
    setLeaving(null);
    setPersonRound(n => n + 1);
  };
  const removePerson = async (m: Member) => {
    closeLeaving();
    const theirs = devices.filter(d => d.memberId === m.id);
    let ok = true;
    for (const d of theirs) ok = (await sync.removePhone(d.deviceId)) && ok;
    ok = ok && (await leave(m.id));
    setDriveGone(null);
    setRemoved(ok ? {ok: true, text: !theirs.length ? t('{name} is off the family list.', {name: m.name}) : theirs.length === 1 ? t('{name} is off the family list, with their phone.', {name: m.name}) : t('{name} is off the family list, with their {n} phones.', {name: m.name, n: theirs.length})} : {ok: false, text: t('Could not remove {name}. Try again.', {name: m.name})});
    if (ok && theirs.length) await takeOffGoogle(m.name, theirs);
  };

  return (
    <Screen title={t('Family and phones')} loadingKey="family">
      <Card padding={4}>
        <FamilyNameAndPhoto />
      </Card>

      <Card padding={4}>
        <FamilyLanguage />
      </Card>

      {logProblem === null ? (
        <Banner status="success" icon={<Icon icon={ShieldCheckIcon} />} title={t('Every phone here was added by a family member.')} />
      ) : (
        <Banner
          status="error"
          icon={<Icon icon={ShieldExclamationIcon} />}
          title={t('"{deviceName}" was not added by a family member.', {deviceName: deviceLog[logProblem].deviceName})}
          description={t('Potli is ignoring it and has shared nothing with it.')}
        />
      )}

      <Button label={t('Add a phone or laptop')} variant="primary" size="lg" width="100%" icon={<Icon icon={PlusIcon} />} onClick={() => nav.go({name: 'addPhone'})} />
      {devices.length > 1 && <Button label={t('A phone is lost')} size="lg" width="100%" icon={<Icon icon={ExclamationTriangleIcon} />} onClick={() => nav.go({name: 'lostPhone'})} />}
      {removed && <Banner status={removed.ok ? 'success' : 'error'} title={removed.text} />}
      {driveGone && <Banner status="success" title={driveGone} />}

      {members.map(m => {
        const mine = devices.filter(d => d.memberId === m.id);
        return (
          <Card key={m.id} padding={4}>
            <VStack gap={2}>
              <List density="spacious">
                <ListItem
                  itemKey={m.id}
                  swipe={m.id === me ? undefined : personSwipe}
                  startContent={<Avatar name={m.name} size="lg" tooltip={false} />}
                  label={<Heading level={2}>{m.id === me ? t('{name} (you)', {name: m.name}) : m.name}</Heading>}
                  description={
                    <Text type="supporting" color="secondary">
                      {m.caretakerId ? t('No phone. {n} helps.', {n: memberName(m.caretakerId)}) : m.relation || t('Family member')}
                    </Text>
                  }
                />
              </List>
              {mine.length > 0 && (
                <Fold
                  label={t('{name}’s phones', {name: m.name})}
                  trigger={
                    <Text weight="semibold">
                      {mine.length === 1 ? t('1 phone') : t('{n} phones', {n: mine.length})}
                      {mine.some(d => d.deviceId === thisDeviceId) ? t(', including this one') : ''}
                      {mine.some(d => inTouch(sync.seen[d.deviceId]).quiet) ? t(' · one is quiet') : ''}
                    </Text>
                  }
                >
                  <List density="spacious">
                    {mine.map(d => {
                      const isMe = d.deviceId === thisDeviceId;
                      const touch = inTouch(sync.seen[d.deviceId]);
                      return (
                        <ListItem
                          key={d.deviceId}
                          itemKey={d.deviceId}
                          swipe={isMe ? undefined : swipe}
                          startContent={<Icon icon={DevicePhoneMobileIcon} size="lg" />}
                          label={<Text size="lg">{d.deviceName}</Text>}
                          description={
                            isMe ? undefined : (
                              <VStack gap={1} hAlign="start">
                                <Text type="supporting" color="secondary">{touch.text}</Text>
                                {touch.quiet && <Badge variant="warning" label={t('Quiet for a month: lost, or Potli deleted?')} />}
                              </VStack>
                            )
                          }
                          endContent={isMe ? <Badge variant="success" label={t('This phone')} /> : undefined}
                        />
                      );
                    })}
                  </List>
                  {mine.some(d => d.deviceId !== thisDeviceId) && <Text color="secondary">{t('Lost or sold? Swipe that phone to the left to remove it.')}</Text>}
                </Fold>
              )}
            </VStack>
          </Card>
        );
      })}

      {isAdding ? (
        <Card padding={4}>
          <VStack gap={3}>
            <Heading level={2}>{t('Add someone without a phone')}</Heading>
            <Text color="secondary">{t('For example a grandparent. You will look after their entries, and the whole family can see them.')}</Text>
            <TextInput label={t('Their name')} value={name} onChange={setName} size="lg" hasAutoFocus />
            <TextInput label={t('They are the family\'s…')} value={relation} onChange={setRelation} size="lg" isOptional />
            <Button label={t('Add them')} variant="primary" size="lg" width="100%" isDisabled={!name.trim()} onClick={addManaged} />
            <Button label={t('Cancel')} variant="ghost" size="lg" width="100%" onClick={() => setAdding(false)} />
          </VStack>
        </Card>
      ) : (
        <Button label={t('Add someone without a phone')} size="lg" width="100%" icon={<Icon icon={UserPlusIcon} />} onClick={() => setAdding(true)} />
      )}

      {sync.files && (
        <Card padding={4}>
          <GoogleAccounts />
        </Card>
      )}

      <Card padding={4}>
        <Fold label={t('Phone history')} trigger={
            <VStack gap={1} hAlign="start">
              <Heading level={2}>{t('Phone history')}</Heading>
              <Text color="secondary">{t('Who added or removed each phone')}</Text>
            </VStack>
          }>
          <List density="spacious">
            {deviceLog.map(e => (
              <ListItem
                key={e.index}
                itemKey={e.index}
                label={`${e.action === 'add' ? 'Added' : 'Removed'}: ${e.deviceName}`}
                description={
                  e.approvedBy === null ? t('{n} · first phone of the family', {n: when(e.when)}) : t('{n} · by {n2}', {n: when(e.when), n2: deviceLog.find(x => x.deviceId === e.approvedBy)?.deviceName ?? t('an unknown device')})
                }
              />
            ))}
          </List>
        </Fold>
      </Card>

      {members.length > 1 && <Text color="secondary">{t('Someone added twice, or no longer in the family? Swipe their name to the left to remove them.')}</Text>}
      {leaving && (
        <RemovePersonDialog
          person={leaving}
          phones={devices.filter(d => d.memberId === leaving.id).length}
          entries={items.filter(i => i.ownerId === leaving.id && !i.inBin).length}
          onRemove={() => void removePerson(leaving)}
          onKeep={closeLeaving}
        />
      )}
      {driveFor && <RemoveGoogleSheet name={driveFor} onDone={text => { setDriveFor(null); if (text) setRemoved(text); }} />}
      {removing && <RemovePhoneDialog phone={removing} owner={memberName(removing.memberId)} onRemove={() => void removePhone(removing)} onKeep={closeRemove} />}
    </Screen>
  );
}

/** The family's name and photo, shared with every family phone. A new photo is saved at once, like a profile picture. */
function FamilyNameAndPhoto() {
  const {profile, saveProfile} = useStore();
  const sync = useSync();
  const [name, setName] = useState(profile?.name ?? '');
  const [saved, setSaved] = useState<string | null>(null);
  const changed = name.trim() !== (profile?.name ?? '');
  const setPhoto = (photo: string | undefined) => void saveProfile({...profile, name: profile?.name ?? '', photo}).then(ok => setSaved(ok ? (photo ? t('New family photo saved.') : t('Family photo removed.')) : null));
  return (
    <VStack gap={3}>
      <FamilyPhotoInput name={profile?.name || name} photo={profile?.photo} onChange={setPhoto} />
      <TextInput label={t('Family name')} value={name} onChange={v => { setName(v); setSaved(null); }} size="lg" />
      {changed && (
        <Button
          label={t('Save family name')}
          variant="primary"
          size="lg"
          width="100%"
          onClick={() => void saveProfile({...profile, name}).then(ok => { setSaved(ok ? t('Family name saved.') : null); if (ok) void sync.renameFolder(name); })}
        />
      )}
      {saved && <Banner status="success" title={t('{saved} Other family phones get it at their next update.', {saved})} />}
    </VStack>
  );
}

/**
 * The family's home language (Kshitij, 14 Dec): every family phone shows it and English, and
 * the recovery sheet prints its steps in both. Kept in the family file, like the family name,
 * and any family member may change it.
 */
function FamilyLanguage() {
  const {profile, saveProfile} = useStore();
  const home = homeOf(profile) ?? 'en';
  const [saved, setSaved] = useState(false);
  const choose = (lang: Lang) =>
    void saveProfile({...profile, name: profile?.name ?? '', language: lang}).then(ok => {
      setSaved(ok);
      if (ok && lang !== 'en') setLanguage(lang);
    });
  const name = LANGS.find(l => l.code === home)?.name ?? '';
  return (
    <VStack gap={3}>
      <Heading level={2}>{t('Family’s language')}</Heading>
      <Text color="secondary">{home === 'en' ? t('Potli shows English only. Choose your family’s own language to show it beside English on every family phone.') : t('Every family phone can show {name} or English. The recovery sheet prints its steps in both.', {name})}</Text>
      <LanguageChooser value={home} onChange={choose} sheetTitle={t('Family’s language')} buttonLabel={home === 'en' ? t('Choose the family’s language') : t('Change from {name}', {name})} english={t('English only')} />
      {saved && <Banner status="success" title={t('{saved} Other family phones get it at their next update.', {saved: t('Family’s language saved.')})} />}
    </VStack>
  );
}

function accessLabel(a: DriveAccess): {title: string; detail: string} {
  if (a.kind === 'anyone') return {title: t('Anyone with the link'), detail: t('Anyone who gets the link can open the locked backup. Remove this.')};
  if (a.kind === 'other') return {title: t('A group or domain'), detail: t('Shared outside one person. Remove it unless you set it up.')};
  const who = a.name && a.name.toLowerCase() !== a.email ? a.email : '';
  if (a.role === 'owner') return {title: a.name || a.email, detail: [who, t('Keeps the backup in their Drive. Cannot be removed.')].filter(Boolean).join(' · ')};
  return {title: a.name || a.email, detail: [who, a.role === 'reader' || a.role === 'commenter' ? t('Can open it') : t('Can open and update it')].filter(Boolean).join(' · ')};
}

/**
 * The Gmail addresses that can open the family backup in Google Drive:
 * see them, add one, change one (add the new, remove the old), remove one.
 */
function GoogleAccounts() {
  const sync = useSync();
  const [isBusy, setBusy] = useState(false);
  const [removing, setRemoving] = useState<DriveAccess | null>(null);
  const [changing, setChanging] = useState<DriveAccess | null>(null);
  const [isAdding, setAdding] = useState(false);
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState<{ok: boolean; text: string} | null>(null);
  const people = sync.people;

  const remove = async (a: DriveAccess) => {
    setRemoving(null);
    setBusy(true);
    const ok = await sync.removePerson(a);
    setBusy(false);
    const name = accessLabel(a).title;
    setMessage(ok ? {ok: true, text: t('{name} can no longer open the family backup.', {name})} : {ok: false, text: t('Could not remove {name}. Only the person who keeps the backup, or someone who can update it, can remove people.', {name})});
  };

  const add = async () => {
    const to = email.trim();
    setBusy(true);
    const ok = await sync.shareWith(to);
    if (ok && changing) {
      const gone = await sync.removePerson(changing);
      setMessage(gone ? {ok: true, text: t('Changed to {to}.', {to})} : {ok: false, text: t('{to} was added, but the old address could not be removed. Remove it below.', {to})});
    } else setMessage(ok ? {ok: true, text: t('Added {to}. Google sends them an email; then add their phone above.', {to})} : {ok: false, text: t('Could not add that address. Check it and try again.')});
    setBusy(false);
    if (ok) {
      setEmail('');
      setAdding(false);
      setChanging(null);
    }
  };

  const form = isAdding || changing;
  // The list opens with the arrow and closes by itself a minute after the last touch
  // (and whenever the page is left), so the page stays tidy.
  const [isOpen, setOpen] = useState(false);
  const closer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const keepOpen = () => {
    if (closer.current) clearTimeout(closer.current);
    closer.current = setTimeout(() => {
      setOpen(false);
      setAdding(false);
      setChanging(null);
      setEmail('');
    }, AUTO_CLOSE_MS);
  };
  useEffect(() => () => {
    if (closer.current) clearTimeout(closer.current);
  }, []);
  const toggle = (open: boolean) => {
    setOpen(open);
    if (open) {
      keepOpen();
      if (people === null) void sync.loadPeople(true);
    }
  };
  const count = people?.length;
  return (
    <Fold
      label={t('Google accounts')}
      isOpen={isOpen}
      onOpenChange={toggle}
      trigger={
        <VStack gap={1} hAlign="start">
          <Heading level={2}>{count ? t('Google accounts with access ({count})', {count}) : t('Google accounts with access')}</Heading>
          <Text color="secondary">{t('Gmail addresses that can open the family backup')}</Text>
        </VStack>
      }
    >
    <VStack gap={3} onPointerDown={keepOpen} onKeyDown={keepOpen}>
      <Text color="secondary">{t('Only these Gmail addresses can open the locked family backup in Google Drive. Check the list now and then.')}</Text>
      {message && <Banner status={message.ok ? 'success' : 'error'} title={message.text} />}
      {sync.peopleProblem && <Banner status="error" title={sync.peopleProblem} />}
      {people === null ? (
        <Button label={t('Show Google accounts')} size="lg" width="100%" icon={<Icon icon={UsersIcon} />} isLoading={isBusy} onClick={() => void sync.loadPeople(true)} />
      ) : (
        <List density="spacious">
          {people.map(a => {
            const l = accessLabel(a);
            return (
              <ListItem
                key={a.key}
                itemKey={a.key}
                startContent={<Icon icon={EnvelopeIcon} size="lg" />}
                label={<Text size="lg" weight="semibold">{l.title}</Text>}
                description={
                  <VStack gap={1} hAlign="start">
                    <Text type="supporting" color="secondary">{l.detail}</Text>
                    {a.kind !== 'user' && <Badge variant="error" label={t('Not a family member')} />}
                    {a.role !== 'owner' && (
                      <HStack gap={2}>
                        {a.kind === 'user' && <Button label={t('Change')} size="lg" isDisabled={isBusy} onClick={() => { setChanging(a); setAdding(false); setEmail(''); }} />}
                        <Button label={t('Remove')} variant="danger-soft" size="lg" isLoading={isBusy} onClick={() => setRemoving(a)} />
                      </HStack>
                    )}
                  </VStack>
                }
              />
            );
          })}
        </List>
      )}
      {form ? (
        <Card padding={3}>
          <VStack gap={3}>
            <Heading level={3}>{changing ? t('New address for {title}', {title: accessLabel(changing).title}) : t('Add a Gmail address')}</Heading>
            <TextInput label={t('Gmail address')} type="email" value={email} onChange={setEmail} size="lg" hasAutoFocus />
            <Button label={changing ? t('Change address') : t('Add')} variant="primary" size="lg" width="100%" isDisabled={!EMAIL.test(email.trim())} isLoading={isBusy} onClick={() => void add()} />
            <Button label={t('Cancel')} variant="ghost" size="lg" width="100%" onClick={() => { setAdding(false); setChanging(null); setEmail(''); }} />
          </VStack>
        </Card>
      ) : (
        <Button label={t('Add a Gmail address')} size="lg" width="100%" icon={<Icon icon={PlusIcon} />} onClick={() => setAdding(true)} />
      )}
      {removing && (
        <AlertDialog
          isOpen
          onOpenChange={o => !o && setRemoving(null)}
          title={t('Remove {title}?', {title: accessLabel(removing).title})}
          description={t('They can no longer open the family backup in Google Drive, so their phone stops getting new entries. What is already on their phone stays there; remove the phone above too if it is lost.')}
          actionLabel={t('Remove')}
          cancelLabel={t('Keep them')}
          onAction={() => void remove(removing)}
        />
      )}
    </VStack>
    </Fold>
  );
}

/**
 * After someone leaves the family, their Google account can still open the locked
 * backup in Google Drive. Potli takes it off by itself when it knows their address;
 * this sheet is only for when it cannot tell (a phone on an older Potli, or no
 * signal), so it is not forgotten (security audit finding 3).
 */
function RemoveGoogleSheet({name, onDone}: {name: string; onDone(result: {ok: boolean; text: string} | null): void}) {
  const sync = useSync();
  const [isBusy, setBusy] = useState(false);
  const accounts = (sync.people ?? []).filter(a => a.kind === 'user' && a.role !== 'owner');
  const remove = async (a: DriveAccess) => {
    setBusy(true);
    const ok = await sync.removePerson(a);
    setBusy(false);
    const who = accessLabel(a).title;
    onDone(ok ? {ok: true, text: t('{name} can no longer open the family backup.', {name: who})} : {ok: false, text: t('Could not remove {name}. Only the person who keeps the backup, or someone who can update it, can remove people.', {name: who})});
  };
  return (
    <BottomSheet label={t('Stop {name} opening the family backup in Google Drive too?', {name})} isOpen onOpenChange={o => !o && onDone(null)} height="auto">
      <VStack gap={3}>
        <Text size="lg">{t('Their Google account can still open the locked backup. Choose their Gmail address to take it off.')}</Text>
        {sync.peopleProblem && <Banner status="error" title={sync.peopleProblem} />}
        {sync.people === null ? (
          <Button label={t('Show Google accounts')} size="lg" width="100%" icon={<Icon icon={UsersIcon} />} onClick={() => void sync.loadPeople(true)} />
        ) : accounts.length ? (
          accounts.map(a => <Button key={a.key} label={accessLabel(a).title} variant="danger-soft" size="lg" width="100%" isLoading={isBusy} icon={<Icon icon={EnvelopeIcon} />} onClick={() => void remove(a)} />)
        ) : (
          <Text color="secondary">{t('No one else has a Gmail address on the backup.')}</Text>
        )}
        <Button label={t('Keep their Google access')} variant="ghost" size="lg" width="100%" onClick={() => onDone(null)} />
      </VStack>
    </BottomSheet>
  );
}

/**
 * The conscious step after a swipe (Kshitij, 10 Dec): the swipe only asks, this
 * screen decides. Astryx's Dialog dims the whole page behind it and moves in
 * with the theme's dialog motion; it cannot be closed by a stray tap outside.
 */
function RemovePhoneDialog({phone, owner, onRemove, onKeep}: {phone: ActiveDevice; owner: string; onRemove(): void; onKeep(): void}) {
  return (
    <Dialog isOpen onOpenChange={o => !o && onKeep()} purpose="required" width="min(92vw, 420px)" padding={5} aria-label={t('Remove {deviceName}?', {deviceName: phone.deviceName})}>
      <VStack gap={4}>
        <VStack gap={3} hAlign="center">
          <Icon icon={TrashIcon} size="lg" color="error" />
          <Heading level={2} justify="center">{t('Remove {deviceName}?', {deviceName: phone.deviceName})}</Heading>
          <Text justify="center">{t('{owner}\'s phone leaves the family. If Potli is opened on it again, it erases itself there.', {owner})}</Text>
          <Text color="secondary" justify="center">
            {t('Use this if the phone is lost, sold, or Potli was deleted from it. To use Potli on it again, add it afresh.')}
          </Text>
        </VStack>
        <VStack gap={3}>
          <Button label={t('Remove the phone')} variant="destructive" size="lg" width="100%" onClick={onRemove} />
          <Button label={t('Keep it')} size="lg" width="100%" onClick={onKeep} />
        </VStack>
      </VStack>
    </Dialog>
  );
}

/** Taking a person off the list: what happens to their phones and entries, in plain words. */
function RemovePersonDialog({person, phones, entries, onRemove, onKeep}: {person: Member; phones: number; entries: number; onRemove(): void; onKeep(): void}) {
  return (
    <Dialog isOpen onOpenChange={o => !o && onKeep()} purpose="required" width="min(92vw, 420px)" padding={5} aria-label={t('Remove {name}?', {name: person.name})}>
      <VStack gap={4}>
        <VStack gap={3} hAlign="center">
          <Icon icon={TrashIcon} size="lg" color="error" />
          <Heading level={2} justify="center">{t('Remove {name}?', {name: person.name})}</Heading>
          <Text justify="center">
            {phones ? phones === 1 ? t('{name} leaves the family list, and their phone leaves the family too.', {name: person.name}) : t('{name} leaves the family list, and their {phones} phones leave the family too.', {name: person.name, phones}) : t('{name} leaves the family list.', {name: person.name})}
          </Text>
          {entries > 0 && (
            <Text color="secondary" justify="center">
              {entries === 1 ? t('Their 1 entry stays in the Family Potli under their name. If they join again with the same name, it is theirs again.') : t('Their {entries} entries stay in the Family Potli under their name. If they join again with the same name, the entries are theirs again.', {entries})}
            </Text>
          )}
        </VStack>
        <VStack gap={3}>
          <Button label={t('Remove {name}', {name: person.name})} variant="destructive" size="lg" width="100%" onClick={onRemove} />
          <Button label={t('Keep them')} size="lg" width="100%" onClick={onKeep} />
        </VStack>
      </VStack>
    </Dialog>
  );
}
