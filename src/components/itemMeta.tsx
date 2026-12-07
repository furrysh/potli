import {Avatar} from '@astryxdesign/core/Avatar';
import {ListItem} from '@astryxdesign/core/List';
import {Text} from '@astryxdesign/core/Text';
import {Badge} from '@astryxdesign/core/Badge';
import {Icon} from '@astryxdesign/core/Icon';
import {ChevronRightIcon} from '@heroicons/react/24/outline';
import type {Item, ItemType} from '../logic/types';
import type {Category} from '../app/nav';
import {possessive} from '../data/fakeFamily';

export const CATEGORY_TYPES: Record<Category, ItemType[]> = {
  pins: ['card', 'upi'],
  logins: ['login'],
  money: ['bank', 'demat', 'investment', 'loan'],
  insurance: ['insurance'],
};

export const CATEGORY_TITLE: Record<Category, string> = {
  pins: 'PINs and cards',
  logins: 'Website and app passwords',
  money: 'Bank and deposits',
  insurance: 'Insurance',
};

export const TYPE_LABEL: Record<ItemType, string> = {
  card: 'Card PIN',
  upi: 'UPI PIN',
  login: 'Website or app password',
  bank: 'Bank account',
  demat: 'DEMAT account',
  insurance: 'Insurance policy',
  investment: 'Fixed deposit, PPF or NPS',
  loan: 'Loan',
  document: 'Where a document is kept',
};

/** Name the item the way a parent says it: "Mom's SBI debit card". */
export function itemName(item: Item): string {
  return `${possessive(item.ownerId)} ${item.title}`;
}

/** A coloured initials badge stands in for bank logos in the mock-up. */
export function ItemBadge({item}: {item: Item}) {
  const who = item.issuer ?? item.site ?? item.title;
  return <Avatar name={who} size="lg" shape="rounded" tooltip={false} />;
}

export function ItemRow({item, onOpen}: {item: Item; onOpen: () => void}) {
  return (
    <ListItem
      itemKey={item.id}
      label={<Text size="lg" weight="semibold">{itemName(item)}</Text>}
      description={TYPE_LABEL[item.type]}
      startContent={<ItemBadge item={item} />}
      endContent={item.dueSoon ? <Badge variant="warning" label={item.dueSoon} /> : <Icon icon={ChevronRightIcon} />}
      onClick={onOpen}
    />
  );
}

export function searchItems(items: Item[], query: string): Item[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  return items.filter(i => {
    if (i.inBin) return false;
    const hay = [itemName(i), i.title, i.issuer, i.site, TYPE_LABEL[i.type], i.type, ...i.facts.map(f => f[1])]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    return words.every(w => hay.includes(w));
  });
}
