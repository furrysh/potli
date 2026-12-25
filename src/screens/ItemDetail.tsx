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
import {useToast} from '../components/useMessage';
import {PencilSquareIcon, TrashIcon} from '@heroicons/react/24/outline';
import {Screen} from '../components/Screen';
import {SecretReveal, PinWarning} from '../components/SecretReveal';
import {ItemBadge, itemName, TYPE_LABEL} from '../components/itemMeta';
import {dueLabel} from '../logic/dueText';
import {useNav} from '../app/nav';
import {useStore} from '../app/store';
import {memberName} from '../app/family';
import {Documents} from '../components/Documents';
import type {ItemType} from '../logic/types';
import {hasTwin, isSame} from '../logic/duplicates';
import {t} from '../i18n';
import {shownChoice} from './add/forms';
import {FamilyNote} from './FamilyNote';

/** Papers belong with accounts, policies, deposits, loans and documents, not with PINs or passwords. */
const DOC_TYPES: ItemType[] = ['bank', 'demat', 'investment', 'insurance', 'loan', 'document'];

export function ItemDetail({id}: {id: string}) {
  const nav = useNav();
  const {items, moveToBin, restore, me: ME} = useStore();
  const showToast = useToast();
  const [isConfirming, setConfirming] = useState(false);
  const item = items.find(i => i.id === id);
  if (!item) return <Screen title={t('Not found')}>{null}</Screen>;
  // A note found by search opens as the person's note page.
  if (item.type === 'note' && !item.inBin) return <FamilyNote memberId={item.ownerId} />;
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
      subtitle={`${t(TYPE_LABEL[item.type])}${item.caretakerId ? ` · ${t('looked after by {name}', {name: memberName(item.caretakerId)})}` : ''}`}
    >
      {other && (
        <Banner
          status="warning"
          title={t('This is saved twice')}
          description={canDelete(item, ME) ? t('Check which one is right, then delete the other one with Delete below.') : hasTwin(item, items) ? t('Anyone in the family can delete a copy saved twice. Delete this one with Delete below, and the other one stays.') : t('Only {n} can delete the extra one.', {n: memberName(item.ownerId)})}
          endContent={<Button label={t('Open the other one')} onClick={() => nav.replace({name: 'item', id: other.id})} />}
        />
      )}
      {item.inBin && (
        <Banner status="warning" title={t('This is in the Bin')} description={t('It will be removed for good after 30 days.')} endContent={<Button label={t('Bring it back')} onClick={() => restore(item.id)} />} />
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
              {t('{length} hidden things. Tap Show to see one for 30 seconds.', {length: item.secrets.length})}</Text>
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
        <Banner status="warning" title={t('No nominee added')} description={t('Ask the bank or insurer to add one. Without it, the family may need court papers to claim.')} />
      )}
      {dueLabel(item) && <Banner status="info" title={dueLabel(item)} />}

      {item.facts.length > 0 && (
        <Card padding={4}>
          <MetadataList columns={2} label={{position: 'top'}} title={<Heading level={3}>{t('What the family can see')}</Heading>}>
            {item.facts.map(([k, v]) => (
              <MetadataListItem key={k} label={t(k)}>
                <Text size="lg" weight="semibold">{shownChoice(v)}</Text>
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
            label={t('Change details')}
            size="lg"
            width="100%"
            icon={<Icon icon={PencilSquareIcon} />}
            onClick={() => showToast({body: t('Changing details comes in the first working version.')})}
          />
        )}
        {!canChange(item, ME) && (
          <Text color="secondary" justify="center">{t('Only {n} can change or delete this.', {n: item.caretakerId ? t('{a} or {b}', {a: memberName(item.ownerId), b: memberName(item.caretakerId)}) : memberName(item.ownerId)})}</Text>
        )}
        {!item.inBin && mayDelete && (
          <Button label={t('Delete')} variant="destructive" size="lg" width="100%" icon={<Icon icon={TrashIcon} />} onClick={() => setConfirming(true)} />
        )}
      </VStack>

      <AlertDialog
        isOpen={isConfirming}
        onOpenChange={setConfirming}
        title={t('Delete {name}?', {name})}
        description={t('You can bring it back from the Bin for 30 days.')}
        actionLabel={t('Delete')}
        cancelLabel={t('Keep it')}
        onAction={() => {
          moveToBin(item.id);
          setConfirming(false);
          nav.back();
          showToast({
            body: t('{name} moved to the Bin.', {name}),
            endContent: <Button label={t('Undo')} variant="primary" size="lg" onClick={() => restore(item.id)} />,
          });
        }}
      />
    </Screen>
  );
}
