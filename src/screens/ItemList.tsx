import {Heading} from '@astryxdesign/core/Heading';
import {Avatar} from '@astryxdesign/core/Avatar';
import {HStack} from '@astryxdesign/core/HStack';
import {Card} from '@astryxdesign/core/Card';
import {canDelete} from '../logic/permissions';
import {hasTwin} from '../logic/duplicates';
import {List} from '@astryxdesign/core/List';
import {Screen} from '../components/Screen';
import {useDeleteWithUndo} from '../components/useDeleteWithUndo';
import {useNav, type Category} from '../app/nav';
import {useStore} from '../app/store';
import {ADD_LABEL, CATEGORY_ICON, CATEGORY_TITLE, CATEGORY_TONE, CATEGORY_TYPES, ItemRow, KindChip} from '../components/itemMeta';
import {Badge} from '@astryxdesign/core/Badge';
import {Text} from '@astryxdesign/core/Text';
import {Button} from '@astryxdesign/core/Button';
import {Icon} from '@astryxdesign/core/Icon';
import {VStack} from '@astryxdesign/core/VStack';
import {PlusCircleIcon} from '@heroicons/react/24/outline';
import {t} from '../i18n';
import {phrase} from '../i18n/phrase';

/** Where scanned papers go, said where people look for them. */
const DOCS_HINT: Partial<Record<Category, string>> = {
  money: phrase('To keep a passbook, FD receipt or other paper: open it here, then tap Scan a paper.'),
  insurance: phrase('To keep the policy papers: open the policy here, then tap Scan a paper.'),
};

export function ItemList({category}: {category: Category}) {
  const nav = useNav();
  const del = useDeleteWithUndo();
  const {items, me: ME, allMembers: members} = useStore();
  const shown = items.filter(i => !i.inBin && CATEGORY_TYPES[category].includes(i.type));
  return (
    <Screen
      title={t(CATEGORY_TITLE[category])}
      titleStart={<KindChip icon={CATEGORY_ICON[category]} tone={CATEGORY_TONE[category]} />}
      titleEnd={<Badge variant="neutral" label={shown.length === 1 ? t('1 item') : t('{n} items', {n: shown.length})} />}
      loadingKey={`list-${category}`}
    >
      <VStack gap={2}>
        <Button label={t(ADD_LABEL[category])} variant="primary" size="lg" width="100%" icon={<Icon icon={PlusCircleIcon} />} onClick={() => nav.go({name: 'add', category})} />
        {DOCS_HINT[category] && <Text color="secondary">{t(DOCS_HINT[category])}</Text>}
      </VStack>
      {shown.length === 0 && (
        <Text color="secondary" justify="center">
          {t('Nothing saved here yet.')}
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
              <Heading level={2}>{m.id === ME ? t('{name} (you)', {name: m.name}) : m.name}</Heading>
            </HStack>
          }>
            {mine.map(i => (
              <ItemRow key={i.id} item={i} onOpen={() => nav.go({name: 'item', id: i.id})} onDelete={canDelete(i, ME) || hasTwin(i, items) ? () => del(i) : undefined} />
            ))}
          </List>
          </Card>
        );
      })}
      {shown.length > 0 && (
        <Text color="secondary" justify="center">
          {t('Tap any row to open. Shortcuts: swipe right to open, swipe left to delete.')}
        </Text>
      )}
    </Screen>
  );
}
