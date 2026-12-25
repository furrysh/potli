import {Card} from '@astryxdesign/core/Card';
import {VStack} from '@astryxdesign/core/VStack';
import {Icon} from '@astryxdesign/core/Icon';
import {ChevronRightIcon, EnvelopeIcon, PrinterIcon} from '@heroicons/react/24/outline';
import {HStack} from '@astryxdesign/core/HStack';
import {Heading} from '@astryxdesign/core/Heading';
import {Text} from '@astryxdesign/core/Text';
import {Banner} from '@astryxdesign/core/Banner';
import {Badge} from '@astryxdesign/core/Badge';
import {Avatar} from '@astryxdesign/core/Avatar';
import {Button} from '@astryxdesign/core/Button';
import {List, ListItem} from '@astryxdesign/core/List';
import {Screen} from '../components/Screen';
import {ItemBadge, itemName, KindChip, noteName, TYPE_LABEL} from '../components/itemMeta';
import {noteOf} from '../logic/note';
import {canChange} from '../logic/permissions';
import {dueLabel, REGISTER_TYPES} from '../logic/dueText';
import {duplicateGroups} from '../logic/duplicates';
import {useNav} from '../app/nav';
import {useStore} from '../app/store';
import {memberName} from '../app/family';
import type {Item, ItemType} from '../logic/types';
import {t, t as tr} from '../i18n';
import {phrase} from '../i18n/phrase';

// Money and papers first, then PINs and passwords (shown by name only, never the secret).
const COUNT_WORDS: Partial<Record<ItemType, [string, string]>> = {
  card: [phrase('1 card'), phrase('{n} cards')],
  upi: [phrase('1 UPI app'), phrase('{n} UPI apps')],
  login: [phrase('1 website or app'), phrase('{n} websites and apps')],
  bank: [phrase('1 bank account'), phrase('{n} bank accounts')],
  demat: [phrase('1 DEMAT account'), phrase('{n} DEMAT accounts')],
  investment: [phrase('1 deposit'), phrase('{n} deposits')],
  insurance: [phrase('1 policy'), phrase('{n} policies')],
  loan: [phrase('1 loan'), phrase('{n} loans')],
  document: [phrase('1 document'), phrase('{n} documents')],
};

function summary(list: Item[]): string {
  return REGISTER_TYPES.map(t => {
    const n = list.filter(i => i.type === t).length;
    const w = COUNT_WORDS[t];
    return n && w ? (n === 1 ? tr(w[0]) : tr(w[1], {n})) : null;
  })
    .filter(Boolean)
    .join(', ');
}

function fact(i: Item, key: string) {
  return i.facts.find(f => f[0] === key)?.[1];
}

/** The family register: what exists, the nominee, and where papers are kept. */
export function Register() {
  const nav = useNav();
  const {items, allMembers: members, me} = useStore();
  const shown = items.filter(i => !i.inBin && REGISTER_TYPES.includes(i.type));
  const gaps = shown.filter(i => fact(i, 'Nominee') === 'Not added').length;
  // Saved more than once (before the check caught it, or from two phones at once).
  const copies = duplicateGroups(shown);
  const isCopy = new Set(copies.flat().map(i => i.id));

  return (
    <Screen title={t('Family Potli')} loadingKey="register">
      <Text color="secondary">{t('Everything each person has, in one list, including people without a phone. PINs and passwords stay hidden here.')}</Text>
      {copies.map(g => (
        <Banner
          key={g[0].id}
          status="warning"
          title={g.length === 2 ? t('{name} is saved twice', {name: itemName(g[0])}) : t('{name} is saved {n} times', {name: itemName(g[0]), n: g.length})}
          description={g.every(i => i.ownerId === g[0].ownerId) ? t('Open one of the copies below (marked “Saved twice”) and delete it. Anyone in the family can; the other one stays.') : t('Open the extra one below (marked “Saved twice”) and delete it. Only its owner can.')}
        />
      ))}
      {gaps > 0 && <Banner status="warning" title={gaps === 1 ? t('1 thing has no nominee') : t('{gaps} things have no nominee', {gaps})} description={t('Marked below. Ask the bank or insurer to add one.')} />}

      {members.map(m => {
        const mine = shown
          .filter(i => i.ownerId === m.id)
          .sort((a, b) => REGISTER_TYPES.indexOf(a.type) - REGISTER_TYPES.indexOf(b.type));
        // Each person's "If something happens to me" note opens from the top of their card.
        const note = noteOf(items, m.id);
        const mayWrite = !m.leftAt && canChange({ownerId: m.id, caretakerId: m.caretakerId}, me);
        if (!mine.length && !note && !mayWrite) return null;
        return (
          <Card key={m.id} padding={3}>
            <VStack gap={2}>
            <HStack gap={3} vAlign="center">
              <Avatar name={m.name} size="lg" tooltip={false} />
              <VStack gap={0.5}>
                <Heading level={2}>{m.name}</Heading>
                <Text type="supporting" color="secondary">
                  {summary(mine)}
                  {m.caretakerId ? t(' · looked after by {n}', {n: memberName(m.caretakerId)}) : ''}
                  {m.leftAt ? t(' · no longer on the family list') : ''}
                </Text>
              </VStack>
            </HStack>
            <List density="spacious">
              {(note || mayWrite) && (
              <ListItem
                itemKey={`note-${m.id}`}
                startContent={<KindChip icon={EnvelopeIcon} tone="purple" />}
                label={<Text size="lg" weight="semibold">{noteName(m.id)}</Text>}
                description={note ? t('A note for the family') : <Badge variant="neutral" label={t('Not written yet')} />}
                endContent={<Icon icon={ChevronRightIcon} color="secondary" />}
                onClick={() => nav.go({name: 'note', memberId: m.id})}
              />
              )}
              {mine.map(i => {
                // Documents save it as "Where it is kept"; the made-up examples as "Where the original is".
                const where = fact(i, 'Where the original is') ?? fact(i, 'Where it is kept');
                const nominee = fact(i, 'Nominee');
                return (
                  <ListItem
                    key={i.id}
                    itemKey={i.id}
                    startContent={<ItemBadge item={i} />}
                    label={<Text size="lg" weight="semibold">{i.title}</Text>}
                    description={
                      <VStack gap={1} hAlign="start">
                        <Text type="supporting" color="secondary">{where ? t('Kept in: {where}', {where}) : nominee ? t('Nominee: {nominee}', {nominee}) : t(TYPE_LABEL[i.type])}</Text>
                        {isCopy.has(i.id) && <Badge variant="warning" label={t('Saved twice')} />}
                        {nominee === 'Not added' ? <Badge variant="warning" label={t('No nominee')} /> : dueLabel(i) ? <Badge variant="info" label={dueLabel(i)} /> : null}
                      </VStack>
                    }
                    endContent={<Icon icon={ChevronRightIcon} color="secondary" />}
                    onClick={() => nav.go({name: 'item', id: i.id})}
                  />
                );
              })}
            </List>
            {m.caretakerId && (
              <Button
                label={t('Print a large-print list for {name}', {name: m.name})}
                size="lg"
                icon={<Icon icon={PrinterIcon} />}
                onClick={() => nav.go({name: 'print', memberId: m.id})}
              />
            )}
          </VStack>
            </Card>
        );
      })}
      <Text color="secondary" justify="center">
        {t('Potli helps the family find what exists. It does not make anyone a legal heir: banks, depositories and insurers pay out through nominees and succession papers.')}
      </Text>
    </Screen>
  );
}
