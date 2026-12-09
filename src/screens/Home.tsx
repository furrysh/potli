import {memberName} from '../app/family';
import {useSync} from '../app/sync';
import {canDelete} from '../logic/permissions';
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
import {List, ListItem} from '@astryxdesign/core/List';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {
  BuildingLibraryIcon,
  CreditCardIcon,
  KeyIcon,
  ShieldCheckIcon,
  BookOpenIcon,
  PlusCircleIcon,
  MagnifyingGlassIcon,
  UsersIcon,
  Cog6ToothIcon,
  ChevronRightIcon,
} from '@heroicons/react/24/outline';
import type {ComponentType, SVGProps} from 'react';
import {Screen} from '../components/Screen';
import {HomeSkeleton} from '../components/Loading';
import {useDeleteWithUndo} from '../components/useDeleteWithUndo';
import {useNav, type Category} from '../app/nav';
import {useStore} from '../app/store';
import {CATEGORY_TITLE, CATEGORY_TONE, ItemRow, KindChip, categoryOf, searchItems} from '../components/itemMeta';
import {Avatar} from '@astryxdesign/core/Avatar';
import {Badge} from '@astryxdesign/core/Badge';
import {Card} from '@astryxdesign/core/Card';

const TILES: Array<{category: Category; icon: ComponentType<SVGProps<SVGSVGElement>>}> = [
  {category: 'pins', icon: CreditCardIcon},
  {category: 'logins', icon: KeyIcon},
  {category: 'money', icon: BuildingLibraryIcon},
  {category: 'insurance', icon: ShieldCheckIcon},
];

export function Home() {
  const nav = useNav();
  const del = useDeleteWithUndo();
  const {items, notices, dismissNotice, me: ME, profile} = useStore();
  const sync = useSync();
  /** First name of the person holding this phone, for the greeting. */
  const myName = memberName(ME);
  const [query, setQuery] = useState('');
  const results = searchItems(items, query);
  const counts = Object.fromEntries(TILES.map(t => [t.category, items.filter(i => !i.inBin && categoryOf(i.type) === t.category).length])) as Record<Category, number>;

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
          <Text color="secondary">Everything the family keeps, tied up in one potli. Works without internet.</Text>
          <TextInput
            label="Find a PIN or password"
            isLabelHidden
            placeholder="Find a PIN or password"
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
          <List density="spacious" header={<Heading level={2}>{results.length} found</Heading>}>
            {results.map(i => (
              <ItemRow key={i.id} item={i} onOpen={() => nav.go({name: 'item', id: i.id})} onDelete={canDelete(i, ME) ? () => del(i) : undefined} />
            ))}
          </List>
        ) : (
          <EmptyState
            title={`Nothing called "${query.trim()}" yet`}
            description="Check the spelling, or add it now."
            actions={<Button label="Add something" variant="primary" size="lg" onClick={() => nav.go({name: 'add'})} />}
          />
        )
      ) : (
        <VStack gap={5}>
          <Button label="Add something" variant="primary" size="lg" width="100%" icon={<Icon icon={PlusCircleIcon} />} onClick={() => nav.go({name: 'add'})} />
          <ClickableCard label="Family register" variant="yellow" onClick={() => nav.go({name: 'register'})} padding={4}>
            <HStack gap={3} vAlign="center">
              <NavIcon icon={<Icon icon={BookOpenIcon} size="lg" />} />
              <StackItem size="fill">
                <VStack gap={0.5}>
                  <Heading level={3}>Family register</Heading>
                  <Text color="secondary">What everyone owns, nominees, where papers are kept</Text>
                </VStack>
              </StackItem>
              <Icon icon={ChevronRightIcon} color="secondary" />
            </HStack>
          </ClickableCard>
          <VStack gap={2}>
            <Heading level={2}>Look through by kind</Heading>
            <List density="spacious">
              {TILES.map(t => (
                <ListItem
                  key={t.category}
                  itemKey={t.category}
                  startContent={<KindChip icon={t.icon} tone={CATEGORY_TONE[t.category]} />}
                  label={<Text size="lg" weight="semibold">{CATEGORY_TITLE[t.category]}</Text>}
                  endContent={
                    <HStack gap={2} vAlign="center">
                      <Badge variant="neutral" label={String(counts[t.category])} />
                      <Icon icon={ChevronRightIcon} color="secondary" />
                    </HStack>
                  }
                  onClick={() => nav.go({name: 'list', category: t.category})}
                />
              ))}
            </List>
          </VStack>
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
