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
import {CATEGORY_TITLE, CATEGORY_TYPES, ItemRow} from '../components/itemMeta';
import {ME, members} from '../data/fakeFamily';

export function ItemList({category}: {category: Category}) {
  const nav = useNav();
  const del = useDeleteWithUndo();
  const {items} = useStore();
  const shown = items.filter(i => !i.inBin && CATEGORY_TYPES[category].includes(i.type));
  return (
    <Screen title={CATEGORY_TITLE[category]} loadingKey={`list-${category}`}>
      {members.map(m => {
        const mine = shown.filter(i => i.ownerId === m.id);
        if (!mine.length) return null;
        return (
          <Card key={m.id} padding={3}>
          <List hasDividers density="spacious" header={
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
    </Screen>
  );
}
