import {ME} from '../data/fakeFamily';
import {canDelete} from '../logic/permissions';
import {useState} from 'react';
import {TextInput} from '@astryxdesign/core/TextInput';
import {Grid} from '@astryxdesign/core/Grid';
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
import {CATEGORY_TITLE, ItemRow, searchItems} from '../components/itemMeta';

const TILES: Array<{category: Category; icon: ComponentType<SVGProps<SVGSVGElement>>; hint: string}> = [
  {category: 'pins', icon: CreditCardIcon, hint: 'ATM, card and UPI PINs'},
  {category: 'logins', icon: GlobeAltIcon, hint: 'Net banking, shopping, apps'},
  {category: 'money', icon: BuildingLibraryIcon, hint: 'Accounts, FDs, DEMAT, loans'},
  {category: 'insurance', icon: HeartIcon, hint: 'Life, health, vehicle'},
];

export function Home() {
  const nav = useNav();
  const del = useDeleteWithUndo();
  const {items, notices, dismissNotice} = useStore();
  const [query, setQuery] = useState('');
  const results = searchItems(items, query);

  return (
    <Screen title="Potli" loadingKey="home" skeleton={<HomeSkeleton />}>
      {notices.map(n => (
        <Banner key={n} status="info" title={n} description="Added by a family member, checked in person." isDismissable onDismiss={() => dismissNotice(n)} />
      ))}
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
      {query.trim() ? (
        results.length ? (
          <List hasDividers density="spacious" header={<Text type="label">{results.length} found</Text>}>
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
        <VStack gap={6}>
          <Grid columns={2} gap={3}>
            {TILES.map(t => (
              <ClickableCard key={t.category} label={CATEGORY_TITLE[t.category]} onClick={() => nav.go({name: 'list', category: t.category})} padding={4} elevation="low" height="100%">
                <VStack gap={2}>
                  <NavIcon icon={<Icon icon={t.icon} size="lg" />} />
                  <Heading level={3}>{CATEGORY_TITLE[t.category]}</Heading>
                  <Text type="supporting" color="secondary">
                    {t.hint}
                  </Text>
                </VStack>
              </ClickableCard>
            ))}
          </Grid>
          <ClickableCard label="Family register" onClick={() => nav.go({name: 'register'})} padding={4} elevation="low">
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
          <Button label="Add something" variant="primary" size="lg" width="100%" icon={<Icon icon={PlusIcon} />} onClick={() => nav.go({name: 'add'})} />
          <VStack gap={3}>
            <Button label="Family and phones" size="lg" width="100%" icon={<Icon icon={UsersIcon} />} onClick={() => nav.go({name: 'family'})} />
            <Button label="Settings" size="lg" width="100%" icon={<Icon icon={Cog6ToothIcon} />} onClick={() => nav.go({name: 'settings'})} />
          </VStack>
        </VStack>
      )}
    </Screen>
  );
}
