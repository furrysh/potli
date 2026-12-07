import {Text} from '@astryxdesign/core/Text';
import {Button} from '@astryxdesign/core/Button';
import {Card} from '@astryxdesign/core/Card';
import {Heading} from '@astryxdesign/core/Heading';
import {VStack} from '@astryxdesign/core/VStack';
import {List, ListItem} from '@astryxdesign/core/List';
import {Screen} from '../components/Screen';
import {ItemBadge, itemName} from '../components/itemMeta';
import {useStore} from '../app/store';

export function Bin() {
  const {items, restore} = useStore();
  const binned = items.filter(i => i.inBin);
  return (
    <Screen title="Bin">
      <Text color="secondary">Deleted things stay here for 30 days, then they are removed for good.</Text>
      {binned.length ? (
        <List hasDividers density="spacious">
          {binned.map(i => (
            <ListItem key={i.id} itemKey={i.id} startContent={<ItemBadge item={i} />} label={<Text size="lg">{itemName(i)}</Text>} description="30 days left" endContent={<Button label="Bring back" onClick={() => restore(i.id)} />} />
          ))}
        </List>
      ) : (
        <Card padding={4}>
          <VStack gap={1}>
            <Heading level={2}>The Bin is empty</Heading>
            <Text color="secondary">Nothing has been deleted.</Text>
          </VStack>
        </Card>
      )}
    </Screen>
  );
}
