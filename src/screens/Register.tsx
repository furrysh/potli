import {Card} from '@astryxdesign/core/Card';
import {VStack} from '@astryxdesign/core/VStack';
import {Icon} from '@astryxdesign/core/Icon';
import {ChevronRightIcon} from '@heroicons/react/24/outline';
import {HStack} from '@astryxdesign/core/HStack';
import {Heading} from '@astryxdesign/core/Heading';
import {Text} from '@astryxdesign/core/Text';
import {Banner} from '@astryxdesign/core/Banner';
import {Badge} from '@astryxdesign/core/Badge';
import {Avatar} from '@astryxdesign/core/Avatar';
import {Button} from '@astryxdesign/core/Button';
import {Divider} from '@astryxdesign/core/Divider';
import {List, ListItem} from '@astryxdesign/core/List';
import {useToast} from '@astryxdesign/core/Toast';
import {Screen} from '../components/Screen';
import {ItemBadge, TYPE_LABEL} from '../components/itemMeta';
import {useNav} from '../app/nav';
import {useStore} from '../app/store';
import {members, memberName} from '../data/fakeFamily';
import type {Item, ItemType} from '../logic/types';

const REGISTER_TYPES: ItemType[] = ['bank', 'demat', 'investment', 'insurance', 'loan', 'document'];
const COUNT_WORDS: Partial<Record<ItemType, [string, string]>> = {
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
  const {items} = useStore();
  const showToast = useToast();
  const shown = items.filter(i => !i.inBin && REGISTER_TYPES.includes(i.type));
  const gaps = shown.filter(i => fact(i, 'Nominee') === 'Not added').length;

  return (
    <Screen title="Family register" loadingKey="register">
      <Text color="secondary">Everything the family owns, in one list. Secrets stay hidden here.</Text>
      {gaps > 0 && <Banner status="warning" title={`${gaps} ${gaps === 1 ? 'thing has' : 'things have'} no nominee`} description="Marked below. Ask the bank or insurer to add one." />}

      {members.map(m => {
        const mine = shown.filter(i => i.ownerId === m.id);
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
                </Text>
              </VStack>
            </HStack>
            <List hasDividers density="spacious">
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
                onClick={() => showToast({body: `In the working version this prints ${m.name}'s accounts and nominees, with no PINs.`})}
              />
            )}
          </VStack>
            </Card>
        );
      })}
      <Divider />
      <Text type="supporting" color="secondary">
        Potli helps the family find what exists. It does not make anyone a legal heir: banks, depositories and insurers pay out through nominees and succession papers.
      </Text>
    </Screen>
  );
}
