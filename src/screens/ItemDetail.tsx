import {canDelete} from '../logic/permissions';
import {useState} from 'react';
import {VStack} from '@astryxdesign/core/VStack';
import {HStack} from '@astryxdesign/core/HStack';
import {Heading} from '@astryxdesign/core/Heading';
import {Text} from '@astryxdesign/core/Text';
import {Button} from '@astryxdesign/core/Button';
import {Icon} from '@astryxdesign/core/Icon';
import {Divider} from '@astryxdesign/core/Divider';
import {Banner} from '@astryxdesign/core/Banner';
import {MetadataList, MetadataListItem} from '@astryxdesign/core/MetadataList';
import {AlertDialog} from '@astryxdesign/core/AlertDialog';
import {useToast} from '@astryxdesign/core/Toast';
import {PencilSquareIcon, TrashIcon} from '@heroicons/react/24/outline';
import {Screen} from '../components/Screen';
import {SecretReveal} from '../components/SecretReveal';
import {ItemBadge, itemName, TYPE_LABEL} from '../components/itemMeta';
import {useNav} from '../app/nav';
import {useStore} from '../app/store';
import {ME, memberName} from '../data/fakeFamily';

export function ItemDetail({id}: {id: string}) {
  const nav = useNav();
  const {items, moveToBin, restore} = useStore();
  const showToast = useToast();
  const [isConfirming, setConfirming] = useState(false);
  const item = items.find(i => i.id === id);
  if (!item) return <Screen title="Not found">{null}</Screen>;
  const name = itemName(item);
  const noNominee = item.facts.some(([k, v]) => k === 'Nominee' && v === 'Not added');

  return (
    <Screen title={item.title}>
      <HStack gap={3} vAlign="center">
        <ItemBadge item={item} />
        <VStack gap={0.5}>
          <Heading level={2}>{name}</Heading>
          <Text type="supporting" color="secondary">
            {TYPE_LABEL[item.type]}
            {item.caretakerId ? ` · looked after by ${memberName(item.caretakerId)}` : ''}
          </Text>
        </VStack>
      </HStack>

      {item.inBin && (
        <Banner status="warning" title="This is in the Bin" description="It will be removed for good after 30 days." endContent={<Button label="Bring it back" onClick={() => restore(item.id)} />} />
      )}

      {item.secrets.length > 0 && (
        <VStack gap={5}>
          {item.secrets.map(s => (
            <SecretReveal key={s.label} secret={s} />
          ))}
        </VStack>
      )}

      <Divider />
      <MetadataList title={<Heading level={3}>What the family can see</Heading>}>
        {item.facts.map(([k, v]) => (
          <MetadataListItem key={k} label={k}>
            <Text size="lg">{v}</Text>
          </MetadataListItem>
        ))}
      </MetadataList>

      {noNominee && (
        <Banner status="warning" title="No nominee added" description="Ask the bank or insurer to add one. Without it, the family may need court papers to claim." />
      )}
      {item.dueSoon && <Banner status="info" title={item.dueSoon} />}

      <Divider />
      <VStack gap={3}>
        <Button
          label="Change details"
          size="lg"
          width="100%"
          icon={<Icon icon={PencilSquareIcon} />}
          onClick={() => showToast({body: 'Changing details comes in the first working version.'})}
        />
        {!item.inBin && !canDelete(item, ME) && (
          <Text type="supporting" color="secondary">
            Only {item.caretakerId ? `${memberName(item.ownerId)} or ${memberName(item.caretakerId)}` : memberName(item.ownerId)} can delete this.
          </Text>
        )}
        {!item.inBin && canDelete(item, ME) && (
          <Button label="Delete" variant="destructive" size="lg" width="100%" icon={<Icon icon={TrashIcon} />} onClick={() => setConfirming(true)} />
        )}
      </VStack>

      <AlertDialog
        isOpen={isConfirming}
        onOpenChange={setConfirming}
        title={`Delete ${name}?`}
        description="You can bring it back from the Bin for 30 days."
        actionLabel="Delete"
        cancelLabel="Keep it"
        onAction={() => {
          moveToBin(item.id);
          setConfirming(false);
          nav.back();
          showToast({
            body: `${name} moved to the Bin.`,
            endContent: <Button label="Undo" size="sm" onClick={() => restore(item.id)} />,
          });
        }}
      />
    </Screen>
  );
}
