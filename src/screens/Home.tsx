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
import {useDeleteWithUndo} from '../components/useDeleteWithUndo';
import {useNav} from '../app/nav';
import {useStore} from '../app/store';
import {ADD_LABEL, ItemRow, kindFor, searchItems} from '../components/itemMeta';
import {Avatar} from '@astryxdesign/core/Avatar';
import {Card} from '@astryxdesign/core/Card';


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
  // Searching a kind ("insurance", "bank") also offers to add one of that kind.
  const kind = kindFor(query);

  return (
    <Screen title="Potli" loadingKey="home" skeleton={<HomeSkeleton />}>
      {notices.map(n => (
        <Banner key={n} status="info" title={n} description="Added by a family member, checked in person." isDismissable onDismiss={() => dismissNotice(n)} />
      ))}
      {(sync.docs === 'needs-pick' || !!sync.files?.next) && (
        <Banner
          status="info"
          title={sync.files?.next ? 'One step to keep this phone up to date' : 'One step to see family documents'}
          description="Google asks you to select the Potli file once."
          endContent={<Button label="Allow" onClick={() => sync.allowDocs(true)} />}
        />
      )}
      <Card padding={5}>
        <VStack gap={4}>
          <HStack gap={3} vAlign="center">
            {profile?.photo ? <Avatar src={profile.photo} name={profile.name || 'Our family'} size={60} tooltip={false} /> : <Avatar name={profile?.name || myName} size={60} tooltip={false} />}
            <StackItem size="fill">
              <VStack gap={0.5}>
                {profile?.name && <Text color="secondary">{profile.name}</Text>}
                <Heading level={1}>Namaste, {myName}</Heading>
              </VStack>
            </StackItem>
          </HStack>
          <TextInput
            label="Find anything"
            description="A name, a bank, or a kind like PIN or insurance"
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
          <List density="spacious" header={<Heading level={2}>{results.length} found</Heading>}>
            {results.map(i => (
              <ItemRow key={i.id} item={i} onOpen={() => nav.go({name: 'item', id: i.id})} onDelete={canDelete(i, ME) || hasTwin(i, items) ? () => del(i) : undefined} />
            ))}
          </List>
          {kind && <Button label={ADD_LABEL[kind]} size="lg" width="100%" icon={<Icon icon={PlusCircleIcon} />} onClick={() => nav.go({name: 'add', category: kind})} />}
          </VStack>
        ) : (
          <EmptyState
            title={`Nothing called "${query.trim()}" yet`}
            description="Check the spelling, or add it now."
            actions={<Button label={kind ? ADD_LABEL[kind] : 'Add something new'} variant="primary" size="lg" onClick={() => nav.go(kind ? {name: 'add', category: kind} : {name: 'add'})} />}
          />
        )
      ) : (
        <VStack gap={4}>
          {/* Two big doors and nothing else (Kshitij, 10 Dec): add something, or see everything. Finding is the search above. */}
          <ClickableCard label="Add something new" variant="pink" onClick={() => nav.go({name: 'add'})} padding={5}>
            <HStack gap={4} vAlign="center">
              <NavIcon icon={<Icon icon={PlusCircleIcon} size="lg" />} />
              <StackItem size="fill">
                <VStack gap={1}>
                  <Heading level={2}>Add something new</Heading>
                  <Text>A PIN, password, bank account, policy or a paper</Text>
                </VStack>
              </StackItem>
              <Icon icon={ChevronRightIcon} color="secondary" />
            </HStack>
          </ClickableCard>
          <ClickableCard label="Family Potli" variant="yellow" onClick={() => nav.go({name: 'register'})} padding={5}>
            <HStack gap={4} vAlign="center">
              <NavIcon icon={<Icon icon={BookOpenIcon} size="lg" />} />
              <StackItem size="fill">
                <VStack gap={1}>
                  <Heading level={2}>Family Potli</Heading>
                  <Text color="secondary">{total > 1 ? `All ${total} things the family keeps, person by person` : 'Everything the family keeps, person by person'}</Text>
                </VStack>
              </StackItem>
              <Icon icon={ChevronRightIcon} color="secondary" />
            </HStack>
          </ClickableCard>
          <VStack gap={3}>
            {[
              {label: 'Family and phones', icon: UsersIcon, to: {name: 'family'} as const},
              {label: 'Settings', icon: Cog6ToothIcon, to: {name: 'settings'} as const},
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
