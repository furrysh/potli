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
import {createSwipe} from '@astryxdesign/core/Swipe';
import {DevicePhoneMobileIcon, EnvelopeIcon, PlusIcon, TrashIcon, ShieldCheckIcon, ShieldExclamationIcon, UserPlusIcon, UsersIcon} from '@heroicons/react/24/outline';
import {Screen} from '../components/Screen';
import {FamilyPhotoInput} from '../components/FamilyPhotoInput';
import {useStore} from '../app/store';
import {useNav} from '../app/nav';
import {useSync} from '../app/sync';
import {memberName} from '../app/family';
import type {DriveAccess} from '../google/drive';
import type {ActiveDevice} from '../logic/deviceLog';
import type {Member} from '../logic/types';

function when(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString(undefined, {day: 'numeric', month: 'short', year: 'numeric'});
}

function newMemberId(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(9)), b => b.toString(16).padStart(2, '0')).join('');
}

const QUIET_DAYS = 30;
const AUTO_CLOSE_MS = 60_000;
const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

/** When a phone last updated the family copy, and whether it has gone quiet. */
function inTouch(seen: string | undefined): {text: string; quiet: boolean} {
  if (!seen) return {text: 'Not in touch since this version', quiet: false};
  const days = Math.floor((Date.now() - Date.parse(seen)) / 86_400_000);
  if (days < 1) return {text: 'In touch today', quiet: false};
  return {text: `Last in touch ${when(seen)}`, quiet: days >= QUIET_DAYS};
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
    setRemoved(
      ok
        ? {ok: true, text: goes ? `${d.deviceName} is out of the family, and so is ${person.name}, who has no other phone. If ${person.name} should no longer open the backup at all, remove their Google account below.` : `${d.deviceName} is out of the family.`}
        : {ok: false, text: `Could not remove ${d.deviceName}. Try again.`},
    );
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
    setRemoved(ok ? {ok: true, text: `${m.name} is off the family list${theirs.length ? `, with ${theirs.length === 1 ? 'their phone' : `their ${theirs.length} phones`}` : ''}.`} : {ok: false, text: `Could not remove ${m.name}. Try again.`});
  };

  return (
    <Screen title="Family and phones" loadingKey="family">
      <Card padding={4}>
        <FamilyNameAndPhoto />
      </Card>

      {logProblem === null ? (
        <Banner status="success" icon={<Icon icon={ShieldCheckIcon} />} title="Every phone here was added by a family member." />
      ) : (
        <Banner
          status="error"
          icon={<Icon icon={ShieldExclamationIcon} />}
          title={`"${deviceLog[logProblem].deviceName}" was not added by a family member.`}
          description="Potli is ignoring it and has shared nothing with it."
        />
      )}

      <Button label="Add a phone or laptop" variant="primary" size="lg" width="100%" icon={<Icon icon={PlusIcon} />} onClick={() => nav.go({name: 'addPhone'})} />
      {removed && <Banner status={removed.ok ? 'success' : 'error'} title={removed.text} />}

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
                  label={<Heading level={2}>{m.id === me ? `${m.name} (you)` : m.name}</Heading>}
                  description={
                    <Text type="supporting" color="secondary">
                      {m.caretakerId ? `No phone. ${memberName(m.caretakerId)} helps.` : m.relation || 'Family member'}
                    </Text>
                  }
                />
              </List>
              {mine.length > 0 && (
                <Fold
                  label={`${m.name}’s phones`}
                  trigger={
                    <Text weight="semibold">
                      {mine.length === 1 ? '1 phone' : `${mine.length} phones`}
                      {mine.some(d => d.deviceId === thisDeviceId) ? ', including this one' : ''}
                      {mine.some(d => inTouch(sync.seen[d.deviceId]).quiet) ? ' · one is quiet' : ''}
                    </Text>
                  }
                >
                  <List density="spacious">
                    {mine.map(d => {
                      const isMe = d.deviceId === thisDeviceId;
                      const t = inTouch(sync.seen[d.deviceId]);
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
                                <Text type="supporting" color="secondary">{t.text}</Text>
                                {t.quiet && <Badge variant="warning" label="Quiet for a month: lost, or Potli deleted?" />}
                              </VStack>
                            )
                          }
                          endContent={isMe ? <Badge variant="success" label="This phone" /> : undefined}
                        />
                      );
                    })}
                  </List>
                  {mine.some(d => d.deviceId !== thisDeviceId) && <Text color="secondary">Lost or sold? Swipe that phone to the left to remove it.</Text>}
                </Fold>
              )}
            </VStack>
          </Card>
        );
      })}

      {isAdding ? (
        <Card padding={4}>
          <VStack gap={3}>
            <Heading level={2}>Add someone without a phone</Heading>
            <Text color="secondary">For example a grandparent. You will look after their entries, and the whole family can see them.</Text>
            <TextInput label="Their name" value={name} onChange={setName} size="lg" hasAutoFocus />
            <TextInput label="They are the family's…" value={relation} onChange={setRelation} size="lg" isOptional />
            <Button label="Add them" variant="primary" size="lg" width="100%" isDisabled={!name.trim()} onClick={addManaged} />
            <Button label="Cancel" variant="ghost" size="lg" width="100%" onClick={() => setAdding(false)} />
          </VStack>
        </Card>
      ) : (
        <Button label="Add someone without a phone" size="lg" width="100%" icon={<Icon icon={UserPlusIcon} />} onClick={() => setAdding(true)} />
      )}

      {sync.files && (
        <Card padding={4}>
          <GoogleAccounts />
        </Card>
      )}

      <Card padding={4}>
        <Fold label="phone history" trigger={
            <VStack gap={1} hAlign="start">
              <Heading level={2}>Phone history</Heading>
              <Text color="secondary">Who added or removed each phone</Text>
            </VStack>
          }>
          <List density="spacious">
            {deviceLog.map(e => (
              <ListItem
                key={e.index}
                itemKey={e.index}
                label={`${e.action === 'add' ? 'Added' : 'Removed'}: ${e.deviceName}`}
                description={
                  e.approvedBy === null
                    ? `${when(e.when)} · first phone of the family`
                    : `${when(e.when)} · by ${deviceLog.find(x => x.deviceId === e.approvedBy)?.deviceName ?? 'an unknown device'}`
                }
              />
            ))}
          </List>
        </Fold>
      </Card>

      {members.length > 1 && <Text color="secondary">Someone added twice, or no longer in the family? Swipe their name to the left to remove them.</Text>}
      {leaving && (
        <RemovePersonDialog
          person={leaving}
          phones={devices.filter(d => d.memberId === leaving.id).length}
          entries={items.filter(i => i.ownerId === leaving.id && !i.inBin).length}
          onRemove={() => void removePerson(leaving)}
          onKeep={closeLeaving}
        />
      )}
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
  const setPhoto = (photo: string | undefined) => void saveProfile({name: profile?.name ?? '', photo}).then(ok => setSaved(ok ? (photo ? 'New family photo saved.' : 'Family photo removed.') : null));
  return (
    <VStack gap={3}>
      <FamilyPhotoInput name={profile?.name || name} photo={profile?.photo} onChange={setPhoto} />
      <TextInput label="Family name" value={name} onChange={v => { setName(v); setSaved(null); }} size="lg" />
      {changed && (
        <Button
          label="Save family name"
          variant="primary"
          size="lg"
          width="100%"
          onClick={() => void saveProfile({name, photo: profile?.photo}).then(ok => { setSaved(ok ? 'Family name saved.' : null); if (ok) void sync.renameFolder(name); })}
        />
      )}
      {saved && <Banner status="success" title={`${saved} Other family phones get it at their next update.`} />}
    </VStack>
  );
}

function accessLabel(a: DriveAccess): {title: string; detail: string} {
  if (a.kind === 'anyone') return {title: 'Anyone with the link', detail: 'Anyone who gets the link can open the locked backup. Remove this.'};
  if (a.kind === 'other') return {title: 'A group or domain', detail: 'Shared outside one person. Remove it unless you set it up.'};
  const who = a.name && a.name.toLowerCase() !== a.email ? a.email : '';
  if (a.role === 'owner') return {title: a.name || a.email, detail: [who, 'Keeps the backup in their Drive. Cannot be removed.'].filter(Boolean).join(' · ')};
  return {title: a.name || a.email, detail: [who, a.role === 'reader' || a.role === 'commenter' ? 'Can open it' : 'Can open and update it'].filter(Boolean).join(' · ')};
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
    setMessage(ok ? {ok: true, text: `${name} can no longer open the family backup.`} : {ok: false, text: `Could not remove ${name}. Only the person who keeps the backup, or someone who can update it, can remove people.`});
  };

  const add = async () => {
    const to = email.trim();
    setBusy(true);
    const ok = await sync.shareWith(to);
    if (ok && changing) {
      const gone = await sync.removePerson(changing);
      setMessage(gone ? {ok: true, text: `Changed to ${to}.`} : {ok: false, text: `${to} was added, but the old address could not be removed. Remove it below.`});
    } else setMessage(ok ? {ok: true, text: `Added ${to}. Google sends them an email; then add their phone above.`} : {ok: false, text: 'Could not add that address. Check it and try again.'});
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
      label="Google accounts"
      isOpen={isOpen}
      onOpenChange={toggle}
      trigger={
        <VStack gap={1} hAlign="start">
          <Heading level={2}>Google accounts with access{count ? ` (${count})` : ''}</Heading>
          <Text color="secondary">Gmail addresses that can open the family backup</Text>
        </VStack>
      }
    >
    <VStack gap={3} onPointerDown={keepOpen} onKeyDown={keepOpen}>
      <Text color="secondary">Only these Gmail addresses can open the locked family backup in Google Drive. Check the list now and then.</Text>
      {message && <Banner status={message.ok ? 'success' : 'error'} title={message.text} />}
      {sync.peopleProblem && <Banner status="error" title={sync.peopleProblem} />}
      {people === null ? (
        <Button label="Show Google accounts" size="lg" width="100%" icon={<Icon icon={UsersIcon} />} isLoading={isBusy} onClick={() => void sync.loadPeople(true)} />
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
                    {a.kind !== 'user' && <Badge variant="error" label="Not a family member" />}
                    {a.role !== 'owner' && (
                      <HStack gap={2}>
                        {a.kind === 'user' && <Button label="Change" size="lg" isDisabled={isBusy} onClick={() => { setChanging(a); setAdding(false); setEmail(''); }} />}
                        <Button label="Remove" variant="danger-soft" size="lg" isLoading={isBusy} onClick={() => setRemoving(a)} />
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
            <Heading level={3}>{changing ? `New address for ${accessLabel(changing).title}` : 'Add a Gmail address'}</Heading>
            <TextInput label="Gmail address" type="email" value={email} onChange={setEmail} size="lg" hasAutoFocus />
            <Button label={changing ? 'Change address' : 'Add'} variant="primary" size="lg" width="100%" isDisabled={!EMAIL.test(email.trim())} isLoading={isBusy} onClick={() => void add()} />
            <Button label="Cancel" variant="ghost" size="lg" width="100%" onClick={() => { setAdding(false); setChanging(null); setEmail(''); }} />
          </VStack>
        </Card>
      ) : (
        <Button label="Add a Gmail address" size="lg" width="100%" icon={<Icon icon={PlusIcon} />} onClick={() => setAdding(true)} />
      )}
      {removing && (
        <AlertDialog
          isOpen
          onOpenChange={o => !o && setRemoving(null)}
          title={`Remove ${accessLabel(removing).title}?`}
          description="They can no longer open the family backup in Google Drive, so their phone stops getting new entries. What is already on their phone stays there; remove the phone above too if it is lost."
          actionLabel="Remove"
          cancelLabel="Keep them"
          onAction={() => void remove(removing)}
        />
      )}
    </VStack>
    </Fold>
  );
}

/**
 * The conscious step after a swipe (Kshitij, 10 Dec): the swipe only asks, this
 * screen decides. Astryx's Dialog dims the whole page behind it and moves in
 * with the theme's dialog motion; it cannot be closed by a stray tap outside.
 */
function RemovePhoneDialog({phone, owner, onRemove, onKeep}: {phone: ActiveDevice; owner: string; onRemove(): void; onKeep(): void}) {
  return (
    <Dialog isOpen onOpenChange={o => !o && onKeep()} purpose="required" width="min(92vw, 420px)" padding={5} aria-label={`Remove ${phone.deviceName}?`}>
      <VStack gap={4}>
        <VStack gap={3} hAlign="center">
          <Icon icon={TrashIcon} size="lg" color="error" />
          <Heading level={2} justify="center">{`Remove ${phone.deviceName}?`}</Heading>
          <Text justify="center">{`${owner}'s phone leaves the family. If Potli is opened on it again, it erases itself there.`}</Text>
          <Text color="secondary" justify="center">
            Use this if the phone is lost, sold, or Potli was deleted from it. To use Potli on it again, add it afresh.
          </Text>
        </VStack>
        <VStack gap={3}>
          <Button label="Remove the phone" variant="destructive" size="lg" width="100%" onClick={onRemove} />
          <Button label="Keep it" size="lg" width="100%" onClick={onKeep} />
        </VStack>
      </VStack>
    </Dialog>
  );
}

/** Taking a person off the list: what happens to their phones and entries, in plain words. */
function RemovePersonDialog({person, phones, entries, onRemove, onKeep}: {person: Member; phones: number; entries: number; onRemove(): void; onKeep(): void}) {
  return (
    <Dialog isOpen onOpenChange={o => !o && onKeep()} purpose="required" width="min(92vw, 420px)" padding={5} aria-label={`Remove ${person.name}?`}>
      <VStack gap={4}>
        <VStack gap={3} hAlign="center">
          <Icon icon={TrashIcon} size="lg" color="error" />
          <Heading level={2} justify="center">{`Remove ${person.name}?`}</Heading>
          <Text justify="center">
            {phones
              ? `${person.name} leaves the family list, and ${phones === 1 ? 'their phone leaves' : `their ${phones} phones leave`} the family too.`
              : `${person.name} leaves the family list.`}
          </Text>
          {entries > 0 && (
            <Text color="secondary" justify="center">
              {`${entries === 1 ? 'Their 1 entry stays' : `Their ${entries} entries stay`} in the Family Potli under their name. If they join again with the same name, the entries are theirs again.`}
            </Text>
          )}
        </VStack>
        <VStack gap={3}>
          <Button label={`Remove ${person.name}`} variant="destructive" size="lg" width="100%" onClick={onRemove} />
          <Button label="Keep them" size="lg" width="100%" onClick={onKeep} />
        </VStack>
      </VStack>
    </Dialog>
  );
}
