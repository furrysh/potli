import {Icon} from '@astryxdesign/core/Icon';
import {TrashIcon} from '@heroicons/react/24/outline';
import {Text} from '@astryxdesign/core/Text';
import {Button} from '@astryxdesign/core/Button';
import {Card} from '@astryxdesign/core/Card';
import {Heading} from '@astryxdesign/core/Heading';
import {VStack} from '@astryxdesign/core/VStack';
import {List, ListItem} from '@astryxdesign/core/List';
import {Screen} from '../components/Screen';
import {ItemBadge, itemName} from '../components/itemMeta';
import {useStore} from '../app/store';
import {t} from '../i18n';
import {daysLeft} from '../logic/bin';

function daysLeftText(n: number): string {
  return n <= 1 ? t('1 day left') : t('{n} days left', {n});
}

export function Bin() {
  const {items, restore} = useStore();
  const binned = items.filter(i => i.inBin);
  return (
    <Screen title={t('Bin')}>
      <Text color="secondary">{t('Deleted things stay here for 30 days, then they are removed for good.')}</Text>
      {binned.length ? (
        <List density="spacious">
          {binned.map(i => (
            <ListItem key={i.id} itemKey={i.id} startContent={<ItemBadge item={i} />} label={<Text size="lg">{itemName(i)}</Text>} description={daysLeftText(daysLeft(i))} endContent={<Button label={t('Bring back')} onClick={() => restore(i.id)} />} />
          ))}
        </List>
      ) : (
        <Card padding={5}>
          <VStack gap={2} hAlign="center">
            <Icon icon={TrashIcon} size="lg" color="secondary" />
            <Heading level={2} justify="center">{t('The Bin is empty')}</Heading>
            <Text color="secondary" justify="center">{t('Nothing has been deleted in the last 30 days.')}</Text>
          </VStack>
        </Card>
      )}
    </Screen>
  );
}
