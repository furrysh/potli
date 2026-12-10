import {Card} from '@astryxdesign/core/Card';
import {VStack} from '@astryxdesign/core/VStack';
import {Icon} from '@astryxdesign/core/Icon';
import {ChevronRightIcon, PrinterIcon} from '@heroicons/react/24/outline';
import {HStack} from '@astryxdesign/core/HStack';
import {Heading} from '@astryxdesign/core/Heading';
import {Text} from '@astryxdesign/core/Text';
import {Banner} from '@astryxdesign/core/Banner';
import {Badge} from '@astryxdesign/core/Badge';
import {Avatar} from '@astryxdesign/core/Avatar';
import {Button} from '@astryxdesign/core/Button';
import {List, ListItem} from '@astryxdesign/core/List';
import {useToast} from '@astryxdesign/core/Toast';
import {Screen} from '../components/Screen';
import {ItemBadge, itemName, TYPE_LABEL} from '../components/itemMeta';
import {duplicateGroups} from '../logic/duplicates';
import {useNav} from '../app/nav';
import {useStore} from '../app/store';
import {memberName} from '../app/family';
import type {Item, ItemType} from '../logic/types';

// Money and papers first, then PINs and passwords (shown by name only, never the secret).
const REGISTER_TYPES: ItemType[] = ['bank', 'demat', 'investment', 'insurance', 'loan', 'document', 'card', 'upi', 'login'];
const COUNT_WORDS: Record<ItemType, [string, string]> = {
  card: ['card', 'cards'],
  upi: ['UPI app', 'UPI apps'],
  login: ['website or app', 'websites and apps'],
  bank: ['bank account', 'bank accounts'],
  demat: ['DEMAT account', 'DEMAT accounts'],
  investment: ['deposit', 'deposits'],
  insurance: ['policy', 'policies'],
  loan: ['loan', 'loans'],
  document: ['document', 'documents'],
};

function summary(list: Item[]): string {
  return REGISTER_TYPES.map(t => {
    const n = list.filter(i => i.type === t).length;
    const w = COUNT_WORDS[t];
    return n && w ? `${n} ${n === 1 ? w[0] : w[1]}` : null;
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
  const {items, allMembers: members} = useStore();
  const showToast = useToast();
  const shown = items.filter(i => !i.inBin && REGISTER_TYPES.includes(i.type));
  const gaps = shown.filter(i => fact(i, 'Nominee') === 'Not added').length;
  // Saved more than once (before the check caught it, or from two phones at once).
  const copies = duplicateGroups(shown);
  const isCopy = new Set(copies.flat().map(i => i.id));

  return (
    <Screen title="Family Potli" loadingKey="register">
      <Text color="secondary">Everything each person has, in one list, including people without a phone. PINs and passwords stay hidden here.</Text>
      {copies.map(g => (
        <Banner
          key={g[0].id}
          status="warning"
          title={`${itemName(g[0])} is saved ${g.length === 2 ? 'twice' : `${g.length} times`}`}
          description={g.every(i => i.ownerId === g[0].ownerId) ? 'Open one of the copies below (marked “Saved twice”) and delete it. Anyone in the family can; the other one stays.' : `Open the extra one below (marked “Saved twice”) and delete it. Only its owner can.`}
        />
      ))}
      {gaps > 0 && <Banner status="warning" title={`${gaps} ${gaps === 1 ? 'thing has' : 'things have'} no nominee`} description="Marked below. Ask the bank or insurer to add one." />}

      {members.map(m => {
        const mine = shown
          .filter(i => i.ownerId === m.id)
          .sort((a, b) => REGISTER_TYPES.indexOf(a.type) - REGISTER_TYPES.indexOf(b.type));
        if (!mine.length) return null;
        return (
          <Card key={m.id} padding={3}>
            <VStack gap={2}>
            <HStack gap={3} vAlign="center">
              <Avatar name={m.name} size="lg" tooltip={false} />
              <VStack gap={0.5}>
                <Heading level={2}>{m.name}</Heading>
                <Text type="supporting" color="secondary">
                  {summary(mine)}
                  {m.caretakerId ? ` · looked after by ${memberName(m.caretakerId)}` : ''}
                  {m.leftAt ? ' · no longer on the family list' : ''}
                </Text>
              </VStack>
            </HStack>
            <List density="spacious">
              {mine.map(i => {
                const where = fact(i, 'Where the original is');
                const nominee = fact(i, 'Nominee');
                return (
                  <ListItem
                    key={i.id}
                    itemKey={i.id}
                    startContent={<ItemBadge item={i} />}
                    label={<Text size="lg" weight="semibold">{i.title}</Text>}
                    description={
                      <VStack gap={1} hAlign="start">
                        <Text type="supporting" color="secondary">{where ? `Kept in: ${where}` : nominee ? `Nominee: ${nominee}` : TYPE_LABEL[i.type]}</Text>
                        {isCopy.has(i.id) && <Badge variant="warning" label="Saved twice" />}
                        {nominee === 'Not added' ? <Badge variant="warning" label="No nominee" /> : i.dueSoon ? <Badge variant="info" label={i.dueSoon} /> : null}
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
                label={`Print a large-print list for ${m.name}`}
                size="lg"
                icon={<Icon icon={PrinterIcon} />}
                onClick={() => showToast({body: `In the working version this prints ${m.name}'s accounts and nominees, with no PINs.`})}
              />
            )}
          </VStack>
            </Card>
        );
      })}
      <Text color="secondary" justify="center">
        Potli helps the family find what exists. It does not make anyone a legal heir: banks, depositories and insurers pay out through nominees and succession papers.
      </Text>
    </Screen>
  );
}
