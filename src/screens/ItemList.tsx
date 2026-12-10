import {Heading} from '@astryxdesign/core/Heading';
import {Avatar} from '@astryxdesign/core/Avatar';
import {HStack} from '@astryxdesign/core/HStack';
import {Card} from '@astryxdesign/core/Card';
import {canDelete} from '../logic/permissions';
import {List} from '@astryxdesign/core/List';
import {Screen} from '../components/Screen';
import {useDeleteWithUndo} from '../components/useDeleteWithUndo';
import {useNav, type Category} from '../app/nav';
import {useStore} from '../app/store';
import {CATEGORY_ICON, CATEGORY_TITLE, CATEGORY_TONE, CATEGORY_TYPES, ItemRow, KindChip} from '../components/itemMeta';
import {Badge} from '@astryxdesign/core/Badge';
import {Text} from '@astryxdesign/core/Text';
import {Button} from '@astryxdesign/core/Button';
import {Icon} from '@astryxdesign/core/Icon';
import {VStack} from '@astryxdesign/core/VStack';
import {PlusCircleIcon} from '@heroicons/react/24/outline';

/** The Add button on each kind's page: people look for Add where the things are (Kshitij, 10 Dec). */
const ADD_LABEL: Record<Category, string> = {
  pins: 'Add a card or UPI PIN',
  logins: 'Add a website or app password',
  money: 'Add a bank account, deposit or loan',
  insurance: 'Add an insurance policy',
};
/** Where scanned papers go, said where people look for them. */
const DOCS_HINT: Partial<Record<Category, string>> = {
  money: 'To keep a passbook, FD receipt or other paper: open it here, then tap Scan a paper.',
  insurance: 'To keep the policy papers: open the policy here, then tap Scan a paper.',
};

export function ItemList({category}: {category: Category}) {
  const nav = useNav();
  const del = useDeleteWithUndo();
  const {items, me: ME, members} = useStore();
  const shown = items.filter(i => !i.inBin && CATEGORY_TYPES[category].includes(i.type));
  return (
    <Screen
      title={CATEGORY_TITLE[category]}
      titleStart={<KindChip icon={CATEGORY_ICON[category]} tone={CATEGORY_TONE[category]} />}
      titleEnd={<Badge variant="neutral" label={`${shown.length} ${shown.length === 1 ? 'item' : 'items'}`} />}
      loadingKey={`list-${category}`}
    >
      <VStack gap={2}>
        <Button label={ADD_LABEL[category]} variant="primary" size="lg" width="100%" icon={<Icon icon={PlusCircleIcon} />} onClick={() => nav.go({name: 'add', category})} />
        {DOCS_HINT[category] && <Text color="secondary">{DOCS_HINT[category]}</Text>}
      </VStack>
      {shown.length === 0 && (
        <Text color="secondary" justify="center">
          Nothing saved here yet.
        </Text>
      )}
      {members.map(m => {
        const mine = shown.filter(i => i.ownerId === m.id);
        if (!mine.length) return null;
        return (
          <Card key={m.id} padding={3}>
          <List density="spacious" header={
            <HStack gap={2} vAlign="center">
              <Avatar name={m.name} size="lg" tooltip={false} />
              <Heading level={2}>{m.id === ME ? `${m.name} (you)` : m.name}</Heading>
            </HStack>
          }>
            {mine.map(i => (
              <ItemRow key={i.id} item={i} onOpen={() => nav.go({name: 'item', id: i.id})} onDelete={canDelete(i, ME) ? () => del(i) : undefined} />
            ))}
          </List>
          </Card>
        );
      })}
      {shown.length > 0 && (
        <Text color="secondary" justify="center">
          Tap any row to open. Shortcuts: swipe right to open, swipe left to delete.
        </Text>
      )}
    </Screen>
  );
}
