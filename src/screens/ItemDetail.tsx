import {Card} from '@astryxdesign/core/Card';
import {canChange, canDelete} from '../logic/permissions';
import {useState} from 'react';
import {VStack} from '@astryxdesign/core/VStack';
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
import {SecretReveal, PinWarning} from '../components/SecretReveal';
import {ItemBadge, itemName, TYPE_LABEL} from '../components/itemMeta';
import {useNav} from '../app/nav';
import {useStore} from '../app/store';
import {memberName} from '../app/family';
import {Documents} from '../components/Documents';
import type {ItemType} from '../logic/types';
import {hasTwin, isSame} from '../logic/duplicates';

/** Papers belong with accounts, policies, deposits, loans and documents, not with PINs or passwords. */
const DOC_TYPES: ItemType[] = ['bank', 'demat', 'investment', 'insurance', 'loan', 'document'];

export function ItemDetail({id}: {id: string}) {
  const nav = useNav();
  const {items, moveToBin, restore, me: ME} = useStore();
  const showToast = useToast();
  const [isConfirming, setConfirming] = useState(false);
  const item = items.find(i => i.id === id);
  if (!item) return <Screen title="Not found">{null}</Screen>;
  const name = itemName(item);
  // The same thing saved again: point to the other copy, so one can be deleted.
  const other = item.inBin ? undefined : items.find(i => i.id !== item.id && !i.inBin && isSame(item, i));
  // Anyone may delete a copy saved twice; the other one stays (Kshitij, 10 Dec).
  const mayDelete = canDelete(item, ME) || hasTwin(item, items);
  const noNominee = item.facts.some(([k, v]) => k === 'Nominee' && v === 'Not added');

  return (
    <Screen
      title={name}
      titleStart={<ItemBadge item={item} size={56} />}
      subtitle={`${TYPE_LABEL[item.type]}${item.caretakerId ? ` · looked after by ${memberName(item.caretakerId)}` : ''}`}
    >
      {other && (
        <Banner
          status="warning"
          title="This is saved twice"
          description={canDelete(item, ME) ? 'Check which one is right, then delete the other one with Delete below.' : hasTwin(item, items) ? 'Anyone in the family can delete a copy saved twice. Delete this one with Delete below, and the other one stays.' : `Only ${memberName(item.ownerId)} can delete the extra one.`}
          endContent={<Button label="Open the other one" onClick={() => nav.replace({name: 'item', id: other.id})} />}
        />
      )}
      {item.inBin && (
        <Banner status="warning" title="This is in the Bin" description="It will be removed for good after 30 days." endContent={<Button label="Bring it back" onClick={() => restore(item.id)} />} />
      )}

      {item.secrets.length === 1 && (
        <Card padding={4}>
          <SecretReveal secret={item.secrets[0]} />
        </Card>
      )}
      {item.secrets.length > 1 && (
        <Card padding={4}>
          <VStack gap={4}>
            <Text color="secondary">
              {item.secrets.length} hidden things. Tap Show to see one for 30 seconds.
            </Text>
            {item.secrets.map((x, i) => (
              <VStack key={x.label} gap={4}>
                {i > 0 && <Divider />}
                <SecretReveal secret={x} isCompact hasWarning={false} />
              </VStack>
            ))}
            {item.secrets.some(x => x.kind === 'pin' || x.kind === 'password') && <PinWarning />}
          </VStack>
        </Card>
      )}

      {noNominee && (
        <Banner status="warning" title="No nominee added" description="Ask the bank or insurer to add one. Without it, the family may need court papers to claim." />
      )}
      {item.dueSoon && <Banner status="info" title={item.dueSoon} />}

      {item.facts.length > 0 && (
        <Card padding={4}>
          <MetadataList columns={2} label={{position: 'top'}} title={<Heading level={3}>What the family can see</Heading>}>
            {item.facts.map(([k, v]) => (
              <MetadataListItem key={k} label={k}>
                <Text size="lg" weight="semibold">{v}</Text>
              </MetadataListItem>
            ))}
          </MetadataList>
        </Card>
      )}

      {DOC_TYPES.includes(item.type) && (
        <Card padding={4}>
          <Documents item={item} />
        </Card>
      )}

      <VStack gap={3}>
        {canChange(item, ME) && (
          <Button
            label="Change details"
            size="lg"
            width="100%"
            icon={<Icon icon={PencilSquareIcon} />}
            onClick={() => showToast({body: 'Changing details comes in the first working version.'})}
          />
        )}
        {!canChange(item, ME) && (
          <Text color="secondary" justify="center">
            Only {item.caretakerId ? `${memberName(item.ownerId)} or ${memberName(item.caretakerId)}` : memberName(item.ownerId)} can change or delete this.
          </Text>
        )}
        {!item.inBin && mayDelete && (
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
            endContent: <Button label="Undo" variant="primary" onClick={() => restore(item.id)} />,
          });
        }}
      />
    </Screen>
  );
}
