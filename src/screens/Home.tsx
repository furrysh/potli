import {memberName} from '../app/family';
import {FamilyBadge} from '../components/FamilyBadge';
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
  GlobeAltIcon,
  HeartIcon,
  MagnifyingGlassIcon,
  PlusIcon,
  UsersIcon,
  Cog6ToothIcon,
  ClipboardDocumentListIcon,
  ChevronRightIcon,
} from '@heroicons/react/24/outline';
import type {ComponentType, SVGProps} from 'react';
import {Screen} from '../components/Screen';
import {HomeSkeleton} from '../components/Loading';
import {useDeleteWithUndo} from '../components/useDeleteWithUndo';
import {useNav, type Category} from '../app/nav';
import {useStore} from '../app/store';
import {CATEGORY_TITLE, CATEGORY_TONE, ItemRow, categoryOf, searchItems} from '../components/itemMeta';
import {Card} from '@astryxdesign/core/Card';

const TILES: Array<{category: Category; icon: ComponentType<SVGProps<SVGSVGElement>>}> = [
  {category: 'pins', icon: CreditCardIcon},
  {category: 'logins', icon: GlobeAltIcon},
  {category: 'money', icon: BuildingLibraryIcon},
  {category: 'insurance', icon: HeartIcon},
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
      <Card variant="purple" padding={5}>
        <VStack gap={4}>
          {profile && <FamilyBadge profile={profile} />}
          <VStack gap={1}>
            <Heading level={2}>Namaste, {myName}</Heading>
            <Text color="secondary">Everything the family keeps, tied up in one potli.</Text>
          </VStack>
          <TextInput
            label="Find a PIN or password"
            placeholder="Type a bank, card, app or website"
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
          <Card padding={3}>
          <List hasDividers density="spacious" header={<Text size="lg" weight="semibold">{results.length} found</Text>}>
            {results.map(i => (
              <ItemRow key={i.id} item={i} onOpen={() => nav.go({name: 'item', id: i.id})} onDelete={canDelete(i, ME) ? () => del(i) : undefined} />
            ))}
          </List>
          </Card>
        ) : (
          <EmptyState
            title={`Nothing called "${query.trim()}" yet`}
            description="Check the spelling, or add it now."
            actions={<Button label="Add something" variant="primary" size="lg" onClick={() => nav.go({name: 'add'})} />}
          />
        )
      ) : (
        <VStack gap={6}>
          <Button label="Add something" variant="primary" size="lg" width="100%" icon={<Icon icon={PlusIcon} />} onClick={() => nav.go({name: 'add'})} />
          <ClickableCard label="Family register" onClick={() => nav.go({name: 'register'})} padding={4}>
            <HStack gap={3} vAlign="center">
              <NavIcon icon={<Icon icon={ClipboardDocumentListIcon} size="lg" />} />
              <StackItem size="fill">
              <VStack gap={1}>
                <Heading level={3}>Family register</Heading>
                <Text type="supporting" color="secondary">
                  What everyone owns, the nominees, and where papers are kept
                </Text>
              </VStack>
              </StackItem>
              <Icon icon={ChevronRightIcon} color="secondary" />
            </HStack>
          </ClickableCard>
          <VStack gap={3}>
            <Heading level={2}>Look through by kind</Heading>
            <Card padding={2}>
              <List hasDividers>
                {TILES.map(t => (
                  <ListItem
                    key={t.category}
                    itemKey={t.category}
                    startContent={<NavIcon icon={<Icon icon={t.icon} color={CATEGORY_TONE[t.category].icon} />} />}
                    label={<Text size="lg" weight="semibold">{CATEGORY_TITLE[t.category]}</Text>}
                    endContent={
                      <HStack gap={2} vAlign="center">
                        <Text color="secondary">{counts[t.category]}</Text>
                        <Icon icon={ChevronRightIcon} color="secondary" />
                      </HStack>
                    }
                    onClick={() => nav.go({name: 'list', category: t.category})}
                  />
                ))}
              </List>
            </Card>
          </VStack>
          <VStack gap={3}>
            <Button label="Family and phones" size="lg" width="100%" icon={<Icon icon={UsersIcon} />} onClick={() => nav.go({name: 'family'})} />
            <Button label="Settings" size="lg" width="100%" icon={<Icon icon={Cog6ToothIcon} />} onClick={() => nav.go({name: 'settings'})} />
          </VStack>
        </VStack>
      )}
    </Screen>
  );
}
