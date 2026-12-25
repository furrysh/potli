import {memberName} from '../app/family';
import {useSync} from '../app/sync';
import {canDelete} from '../logic/permissions';
import {hasTwin} from '../logic/duplicates';
import {useState} from 'react';
import {TextInput} from '@astryxdesign/core/TextInput';
import {ClickableCard} from '@astryxdesign/core/ClickableCard';
import {VStack} from '@astryxdesign/core/VStack';
import {HStack} from '@astryxdesign/core/HStack';
import {Heading} from '@astryxdesign/core/Heading';
import {Text} from '@astryxdesign/core/Text';
import {Icon} from '@astryxdesign/core/Icon';
import {NavIcon} from '@astryxdesign/core/NavIcon';
import {StackItem} from '@astryxdesign/core/Stack';
import {Button} from '@astryxdesign/core/Button';
import {Banner} from '@astryxdesign/core/Banner';
import {List} from '@astryxdesign/core/List';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {
  BookOpenIcon,
  PlusCircleIcon,
  MagnifyingGlassIcon,
  UsersIcon,
  Cog6ToothIcon,
  ChevronRightIcon,
} from '@heroicons/react/24/outline';
import {Screen} from '../components/Screen';
import {HomeSkeleton} from '../components/Loading';
import {RecoveryChanged} from '../components/RecoveryChanged';
import {useDeleteWithUndo} from '../components/useDeleteWithUndo';
import {useNav} from '../app/nav';
import {useStore} from '../app/store';
import {ADD_LABEL, ItemRow, itemName, kindFor, searchItems} from '../components/itemMeta';
import {dueText} from '../logic/dueText';
import {comingUp} from '../logic/comingUp';
import {WARN_AFTER_FAILS} from '../sync/backupCheck';
import {Avatar} from '@astryxdesign/core/Avatar';
import {Card} from '@astryxdesign/core/Card';
import {CalendarNudge, LostPhoneNudge, NoteNudge} from '../components/HomeNudges';
import {t} from '../i18n';


export function Home() {
  const nav = useNav();
  const del = useDeleteWithUndo();
  const {items, notices, dismissNotice, me: ME, profile} = useStore();
  const sync = useSync();
  /** First name of the person holding this phone, for the greeting. */
  const myName = memberName(ME);
  const [query, setQuery] = useState('');
  const results = searchItems(items, query);
  const total = items.filter(i => !i.inBin).length;
  // The next date in the coming 30 days, as one line (plan item 4: kept small on purpose).
  const [today] = useState(() => new Date());
  const upcoming = comingUp(items, today);
  const next = upcoming[0] && items.find(i => i.id === upcoming[0].itemId);
  // Searching a kind ("insurance", "bank") also offers to add one of that kind.
  const kind = kindFor(query);

  return (
    <Screen title={t('Potli')} loadingKey="home" skeleton={<HomeSkeleton />}>
      {notices.map(n => (
        <Banner key={n} status="info" title={n} description={t('Added by a family member, checked in person.')} isDismissable onDismiss={() => dismissNotice(n)} />
      ))}
      <RecoveryChanged />
      {next && (
        <Banner
          status="info"
          title={`${t('Coming up')}: ${itemName(next)} · ${dueText(upcoming[0])}`}
          description={upcoming.length > 1 ? (upcoming.length === 2 ? t('1 more date coming up.') : t('{n} more dates coming up.', {n: upcoming.length - 1})) : undefined}
          endContent={<Button label={t('Open')} onClick={() => nav.go({name: 'item', id: next.id})} />}
        />
      )}
      <LostPhoneNudge />
      <CalendarNudge />
      <NoteNudge />
      {sync.backFrom === 'connect' && sync.googleMessage && <Banner status={sync.googleMessage.ok ? 'success' : 'error'} title={sync.googleMessage.text} />}
      {sync.driveOff && (
        <Banner
          status="info"
          title={t('Keep a safe copy in Google Drive')}
          description={t('Right now everything is only on this phone. With a safe copy, nothing is lost if the phone is.')}
          endContent={<Button label={t('Keep a safe copy')} onClick={() => void sync.connect(true).catch(() => false)} />}
        />
      )}
      {sync.backupMoved && !sync.files?.next && (
        <Banner
          status="warning"
          title={t('The family copy moved to the second backup')}
          description={t('The first one has been out of reach for days. Google asks you to select the new one once.')}
          endContent={<Button label={t('Continue')} onClick={() => void sync.switchToBackup()} />}
        />
      )}
      {sync.keepsBackup && sync.backupCheck && !sync.backupCheck.ok && (sync.backupCheck.fails ?? 1) >= WARN_AFTER_FAILS && (
        <Banner
          status="warning"
          title={t('Potli could not open the second backup')}
          description={t('It has tried a fresh copy every day. Check that your Google Drive has free space. Your entries are safe on this phone and in the family copy.')}
        />
      )}
      {sync.recoveryLink !== 'ok' && (
        <Banner
          status="warning"
          title={t('Your recovery sheet needs printing again')}
          description={
            sync.recoveryLink === 'gone'
              ? t('Its QR code no longer opens the family’s list. Print a new sheet and tear up the old one.')
              : t('Its list has not been updated for two weeks. Open Potli on the phone that made the sheet, or print a new one.')
          }
          endContent={<Button label={t('Print a new sheet')} onClick={() => nav.go({name: 'recoverySheet'})} />}
        />
      )}
      {(sync.docs === 'needs-pick' || !!sync.files?.next) && (
        <Banner
          status="info"
          title={sync.files?.next ? t('One step to keep this phone up to date') : t('One step to see family documents')}
          description={t('Google asks you to select the Potli file once.')}
          endContent={<Button label={t('Allow')} onClick={() => sync.allowDocs(true)} />}
        />
      )}
      <Card padding={5}>
        <VStack gap={4}>
          <HStack gap={3} vAlign="center">
            {profile?.photo ? <Avatar src={profile.photo} name={profile.name || t('Our family')} size={60} tooltip={false} /> : <Avatar name={profile?.name || myName} size={60} tooltip={false} />}
            <StackItem size="fill">
              <VStack gap={0.5}>
                {profile?.name && <Text color="secondary">{profile.name}</Text>}
                <Heading level={1}>{t('Namaste, {myName}', {myName})}</Heading>
              </VStack>
            </StackItem>
          </HStack>
          <TextInput
            label={t('Find anything')}
            description={t('A name, a bank, or a kind like PIN or insurance')}
            value={query}
            onChange={setQuery}
            startIcon={MagnifyingGlassIcon}
            size="lg"
            hasClear
            type="search"
          />
        </VStack>
      </Card>
      {query.trim() ? (
        results.length ? (
          <VStack gap={3}>
          <List density="spacious" header={<Heading level={2}>{t('{n} found', {n: results.length})}</Heading>}>
            {results.map(i => (
              <ItemRow key={i.id} item={i} onOpen={() => nav.go({name: 'item', id: i.id})} onDelete={canDelete(i, ME) || hasTwin(i, items) ? () => del(i) : undefined} />
            ))}
          </List>
          {kind && <Button label={t(ADD_LABEL[kind])} size="lg" width="100%" icon={<Icon icon={PlusCircleIcon} />} onClick={() => nav.go({name: 'add', category: kind})} />}
          </VStack>
        ) : (
          <EmptyState
            title={t('Nothing called "{query}" yet', {query: query.trim()})}
            description={t('Check the spelling, or add it now.')}
            actions={<Button label={kind ? t(ADD_LABEL[kind]) : t('Add something new')} variant="primary" size="lg" onClick={() => nav.go(kind ? {name: 'add', category: kind} : {name: 'add'})} />}
          />
        )
      ) : (
        <VStack gap={4}>
          {/* Two big doors and nothing else (Kshitij, 10 Dec): add something, or see everything. Finding is the search above. */}
          <ClickableCard label={t('Add something new')} variant="pink" onClick={() => nav.go({name: 'add'})} padding={5}>
            <HStack gap={4} vAlign="center">
              <NavIcon icon={<Icon icon={PlusCircleIcon} size="lg" />} />
              <StackItem size="fill">
                <VStack gap={1}>
                  <Heading level={2}>{t('Add something new')}</Heading>
                  <Text>{t('A PIN, password, bank account, policy or a paper')}</Text>
                </VStack>
              </StackItem>
              <Icon icon={ChevronRightIcon} color="secondary" />
            </HStack>
          </ClickableCard>
          <ClickableCard label={t('Family Potli')} variant="yellow" onClick={() => nav.go({name: 'register'})} padding={5}>
            <HStack gap={4} vAlign="center">
              <NavIcon icon={<Icon icon={BookOpenIcon} size="lg" />} />
              <StackItem size="fill">
                <VStack gap={1}>
                  <Heading level={2}>{t('Family Potli')}</Heading>
                  <Text color="secondary">{total > 1 ? t('All {total} things the family keeps, person by person', {total}) : t('Everything the family keeps, person by person')}</Text>
                </VStack>
              </StackItem>
              <Icon icon={ChevronRightIcon} color="secondary" />
            </HStack>
          </ClickableCard>
          <VStack gap={3}>
            {[
              {label: t('Family and phones'), icon: UsersIcon, to: {name: 'family'} as const},
              {label: t('Settings'), icon: Cog6ToothIcon, to: {name: 'settings'} as const},
            ].map(l => (
              <ClickableCard key={l.label} label={l.label} variant="muted" onClick={() => nav.go(l.to)} padding={4}>
                <HStack gap={3} vAlign="center">
                  <Icon icon={l.icon} size="lg" color="accent" />
                  <StackItem size="fill">
                    <Text size="lg" weight="semibold">{l.label}</Text>
                  </StackItem>
                  <Icon icon={ChevronRightIcon} color="secondary" />
                </HStack>
              </ClickableCard>
            ))}
          </VStack>
        </VStack>
      )}
    </Screen>
  );
}
