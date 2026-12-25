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
import {inShowOrder} from '../logic/credentials';
import {memberName} from '../app/family';
import {Documents} from '../components/Documents';
import type {ItemType} from '../logic/types';
import type {EntryChange} from '../vault/vault';
import {hasTwin, isSame} from '../logic/duplicates';
import {dateLocale, t} from '../i18n';
import {shownChoice} from './add/forms';
import {FamilyNote} from './FamilyNote';

/** Papers belong with accounts, policies, deposits, loans and documents, not with PINs or passwords. */
const DOC_TYPES: ItemType[] = ['bank', 'demat', 'investment', 'insurance', 'loan', 'document'];

export function ItemDetail({id}: {id: string}) {
  const nav = useNav();
  const {items, changes, moveToBin, restore, me: ME} = useStore();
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
  // User IDs first and in plain text; only PINs and passwords stay hidden (Kshitij, 25 Dec).
  const {ids, hidden} = inShowOrder(item.secrets);
  const noNominee = item.facts.some(([k, v]) => k === 'Nominee' && v === 'Not added');
  const history = changeLine(changes[item.id], ME);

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

      {item.secrets.length > 0 && (
        <Card padding={4}>
          <VStack gap={4}>
            {ids.map((x, i) => (
              <VStack key={x.label} gap={4}>
                {i > 0 && <Divider />}
                <SecretReveal secret={x} />
              </VStack>
            ))}
            {ids.length > 0 && hidden.length > 0 && <Divider />}
            {hidden.length > 1 && (
              <Text color="secondary">{t('{length} hidden things. Tap Show to see one for 30 seconds.', {length: hidden.length})}</Text>
            )}
            {hidden.map((x, i) => (
              <VStack key={x.label} gap={4}>
                {i > 0 && <Divider />}
                <SecretReveal secret={x} isCompact hasWarning={false} />
              </VStack>
            ))}
            {hidden.length > 0 && (item.secrets.length > 1 || hidden[0].kind === 'pin') && <PinWarning one={hidden.length === 1} />}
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

      {history && <Text color="secondary" justify="center">{history}</Text>}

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

/**
 * Entry history (Potli plan; Kshitij, 25 Dec: no manager area): one grey line on
 * every entry saying who last changed it and when, taken from the signature on the
 * entry itself, so it shows the phone that really saved it.
 */
function changeLine(change: EntryChange | undefined, me: string): string | null {
  if (!change) return null;
  const d = new Date(change.at);
  if (Number.isNaN(d.getTime())) return null;
  const date = d.toLocaleDateString(dateLocale(), {day: 'numeric', month: 'long', year: 'numeric'});
  if (change.by === me) return change.isFirst ? t('Added by you on {date}.', {date}) : t('Last changed by you on {date}.', {date});
  const name = memberName(change.by);
  return change.isFirst ? t('Added by {name} on {date}.', {name, date}) : t('Last changed by {name} on {date}.', {name, date});
}
