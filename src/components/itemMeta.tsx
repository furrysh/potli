import {NavIcon} from '@astryxdesign/core/NavIcon';
import {ListItem} from '@astryxdesign/core/List';
import {createSwipe} from '@astryxdesign/core/Swipe';
import {useMemo} from 'react';
import {EyeIcon, TrashIcon} from '@heroicons/react/24/outline';
import {Text} from '@astryxdesign/core/Text';
import {Badge} from '@astryxdesign/core/Badge';
import {Icon} from '@astryxdesign/core/Icon';
import {
  ChevronRightIcon,
  CreditCardIcon,
  DevicePhoneMobileIcon,
  GlobeAltIcon,
  BuildingLibraryIcon,
  ChartBarIcon,
  HeartIcon,
  BanknotesIcon,
  HomeModernIcon,
  DocumentTextIcon,
} from '@heroicons/react/24/outline';
import type {ComponentType, SVGProps} from 'react';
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

/**
 * Each kind of thing has its own jewel colour, so a parent can say
 * "the green one": saffron PINs, peacock passwords, leaf bank, rose insurance.
 */
export const CATEGORY_TONE: Record<Category, {card: 'orange' | 'teal' | 'green' | 'red'; icon: 'orange' | 'teal' | 'green' | 'red'}> = {
  pins: {card: 'orange', icon: 'orange'},
  logins: {card: 'teal', icon: 'teal'},
  money: {card: 'green', icon: 'green'},
  insurance: {card: 'red', icon: 'red'},
};

export function categoryOf(type: ItemType): Category | null {
  const hit = (Object.keys(CATEGORY_TYPES) as Category[]).find(c => CATEGORY_TYPES[c].includes(type));
  return hit ?? null;
}

export const TYPE_ICON: Record<ItemType, ComponentType<SVGProps<SVGSVGElement>>> = {
  card: CreditCardIcon,
  upi: DevicePhoneMobileIcon,
  login: GlobeAltIcon,
  bank: BuildingLibraryIcon,
  demat: ChartBarIcon,
  insurance: HeartIcon,
  investment: BanknotesIcon,
  loan: HomeModernIcon,
  document: DocumentTextIcon,
};

/** The kind's icon in its jewel colour, for lists of kinds (add flow). */
export function TypeChip({type}: {type: ItemType}) {
  const cat = categoryOf(type);
  return <NavIcon icon={<Icon icon={TYPE_ICON[type]} size="lg" color={cat ? CATEGORY_TONE[cat].icon : 'secondary'} />} />;
}

/** A round icon chip says what kind of thing it is at a glance (no fake bank logos). */
export function ItemBadge({item}: {item: Item}) {
  const cat = categoryOf(item.type);
  return <NavIcon icon={<Icon icon={TYPE_ICON[item.type]} size="lg" color={cat ? CATEGORY_TONE[cat].icon : 'secondary'} />} />;
}

/**
 * Swipe is a shortcut for people who like it (Kshitij, 7 Dec): swipe right to
 * open, left to delete. Every swipe action also has a plain button on the
 * item's own screen, so parents never need to swipe.
 */
export function ItemRow({item, onOpen, onDelete}: {item: Item; onOpen: () => void; onDelete?: () => void}) {
  const swipe = useMemo(
    () =>
      createSwipe({
        leading: [{id: 'open', label: 'Open', icon: <Icon icon={EyeIcon} />, variant: 'accent', onActivate: onOpen}],
        trailing: onDelete ? [{id: 'delete', label: 'Delete', icon: <Icon icon={TrashIcon} />, variant: 'destructive', onActivate: onDelete}] : [],
      }),
    [onOpen, onDelete],
  );
  return (
    <ListItem
      itemKey={item.id}
      swipe={swipe}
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
