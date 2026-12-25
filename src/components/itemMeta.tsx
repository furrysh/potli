import {ListItem} from '@astryxdesign/core/List';
import {createSwipe} from '@astryxdesign/core/Swipe';
import {useMemo} from 'react';
import {EyeIcon, TrashIcon} from '@heroicons/react/24/outline';
import {Text} from '@astryxdesign/core/Text';
import {VStack} from '@astryxdesign/core/VStack';
import {Badge} from '@astryxdesign/core/Badge';
import {Icon} from '@astryxdesign/core/Icon';
import {
  ChevronRightIcon,
  CreditCardIcon,
  DevicePhoneMobileIcon,
  BuildingLibraryIcon,
  ChartBarIcon,
  BanknotesIcon,
  HomeModernIcon,
  DocumentTextIcon,
  EnvelopeIcon,
  KeyIcon,
  ShieldCheckIcon,
} from '@heroicons/react/24/outline';
import type {ComponentType, SVGProps} from 'react';
import type {Item, ItemType} from '../logic/types';
import type {Category} from '../app/nav';
import {me, memberName, possessive} from '../app/family';
import {NOTE_TITLE} from '../logic/note';
import {t} from '../i18n';
import {dueLabel} from '../logic/dueText';
import {phrase} from '../i18n/phrase';

export const CATEGORY_TYPES: Record<Category, ItemType[]> = {
  pins: ['card', 'upi'],
  logins: ['login'],
  money: ['bank', 'demat', 'investment', 'loan'],
  insurance: ['insurance'],
};

export const CATEGORY_TITLE: Record<Category, string> = {
  pins: phrase('PINs and cards'),
  logins: phrase('Website and app passwords'),
  money: phrase('Bank and deposits'),
  insurance: phrase('Insurance'),
};

export const TYPE_LABEL: Record<ItemType, string> = {
  card: phrase('Card PIN'),
  upi: phrase('UPI PIN'),
  login: phrase('Website or app password'),
  bank: phrase('Bank account'),
  demat: phrase('DEMAT account'),
  insurance: phrase('Insurance policy'),
  investment: phrase('Fixed deposit, PPF or NPS'),
  loan: phrase('Loan'),
  document: phrase('Where a document is kept'),
  note: NOTE_TITLE,
};

/** Name the item the way a parent says it: "Mom's SBI debit card". */
export function itemName(item: Item): string {
  // A note's title is the person's own words ("If something happens to me"), so it is named by whose it is.
  if (item.type === 'note') return noteName(item.ownerId);
  return possessive(item.ownerId, item.title);
}

/** "If something happens to me" for this phone's person, "If something happens to Mom" for anyone else. */
export function noteName(memberId: string): string {
  return memberId === me() ? t(NOTE_TITLE) : t('If something happens to {name}', {name: memberName(memberId)});
}

/**
 * Each kind of thing has its own colour (Stitch): pink PINs and cards, blue
 * passwords, green bank and deposits, orange insurance, purple documents.
 * Always with an icon and words, never colour alone.
 */
export type {Tone} from './KindChip';
import {KindChip, type Tone} from './KindChip';
export {KindChip};
export const CATEGORY_TONE: Record<Category, Tone> = {
  pins: 'pink',
  logins: 'blue',
  money: 'green',
  insurance: 'orange',
};

/** The icon for each kind on Home and at the top of its list. */
export const CATEGORY_ICON: Record<Category, ComponentType<SVGProps<SVGSVGElement>>> = {
  pins: CreditCardIcon,
  logins: KeyIcon,
  money: BuildingLibraryIcon,
  insurance: ShieldCheckIcon,
};

export function toneOf(type: ItemType): Tone {
  const cat = categoryOf(type);
  return cat ? CATEGORY_TONE[cat] : 'purple';
}

export function categoryOf(type: ItemType): Category | null {
  const hit = (Object.keys(CATEGORY_TYPES) as Category[]).find(c => CATEGORY_TYPES[c].includes(type));
  return hit ?? null;
}

export const TYPE_ICON: Record<ItemType, ComponentType<SVGProps<SVGSVGElement>>> = {
  card: CreditCardIcon,
  upi: DevicePhoneMobileIcon,
  login: KeyIcon,
  bank: BuildingLibraryIcon,
  demat: ChartBarIcon,
  insurance: ShieldCheckIcon,
  investment: BanknotesIcon,
  loan: HomeModernIcon,
  document: DocumentTextIcon,
  note: EnvelopeIcon,
};

/** The kind's icon in its jewel colour, for lists of kinds (add flow). */
export function TypeChip({type}: {type: ItemType}) {
  return <KindChip icon={TYPE_ICON[type]} tone={toneOf(type)} />;
}

/** A round icon chip says what kind of thing it is at a glance (no fake bank logos). */
export function ItemBadge({item, size}: {item: Item; size?: 48 | 56}) {
  return <KindChip icon={TYPE_ICON[item.type]} tone={toneOf(item.type)} size={size} />;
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
        leading: [{id: 'open', label: t('Open'), icon: <Icon icon={EyeIcon} />, variant: 'accent', onActivate: onOpen}],
        trailing: onDelete ? [{id: 'delete', label: t('Delete'), icon: <Icon icon={TrashIcon} />, variant: 'destructive', onActivate: onDelete}] : [],
      }),
    [onOpen, onDelete],
  );
  const due = dueLabel(item);
  const kind = item.type === 'note' ? t('A note for the family') : t(TYPE_LABEL[item.type]);
  return (
    <ListItem
      itemKey={item.id}
      swipe={swipe}
      label={<Text size="lg" weight="semibold">{itemName(item)}</Text>}
      description={
        due ? (
          <VStack gap={1} hAlign="start">
            <Text type="supporting" color="secondary">{kind}</Text>
            <Badge variant="warning" label={due} />
          </VStack>
        ) : (
          kind
        )
      }
      startContent={<ItemBadge item={item} />}
      endContent={<Icon icon={ChevronRightIcon} />}
      onClick={onOpen}
    />
  );
}

/** Words people type when they look for a kind of thing (the kinds are no longer on Home). */
const KIND_WORDS: Record<Category, string[]> = {
  pins: ['pin', 'card', 'atm', 'debit', 'credit', 'upi', 'gpay', 'phonepe', 'paytm'],
  logins: ['password', 'login', 'website', 'email', 'gmail'],
  money: ['bank', 'account', 'deposit', 'fd', 'ppf', 'nps', 'loan', 'demat', 'shares', 'mutual'],
  insurance: ['insurance', 'policy', 'lic', 'mediclaim', 'health'],
};

/** The kind a search is about ("insurance", "bank pin" → the first word that names one), if any. */
export function kindFor(query: string): Category | null {
  for (const w of query.toLowerCase().split(/\s+/).filter(Boolean)) {
    const word = w.replace(/s$/, '');
    for (const c of Object.keys(KIND_WORDS) as Category[]) if (KIND_WORDS[c].some(k => k === word || k === w)) return c;
  }
  return null;
}

/** The Add button for one kind, on its page and when a search names it. */
export const ADD_LABEL: Record<Category, string> = {
  pins: phrase('Add a card or UPI PIN'),
  logins: phrase('Add a website or app password'),
  money: phrase('Add a bank account, deposit or loan'),
  insurance: phrase('Add an insurance policy'),
};

export function searchItems(items: Item[], query: string): Item[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  return items.filter(i => {
    if (i.inBin) return false;
    const cat = categoryOf(i.type);
    // Potli's own words are searched in English and in the chosen language.
    const hay = [itemName(i), i.title, i.issuer, i.site, TYPE_LABEL[i.type], t(TYPE_LABEL[i.type]), i.type, cat ? CATEGORY_TITLE[cat] : '', cat ? t(CATEGORY_TITLE[cat]) : '', cat ? KIND_WORDS[cat].join(' ') : '', i.docs?.length ? 'document documents paper papers scan' : '', ...i.facts.map(f => f[1])]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    return words.every(w => hay.includes(w));
  });
}

