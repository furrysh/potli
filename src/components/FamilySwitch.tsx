import {useState} from 'react';
import {VStack} from '@astryxdesign/core/VStack';
import {Heading} from '@astryxdesign/core/Heading';
import {Text} from '@astryxdesign/core/Text';
import {Button} from '@astryxdesign/core/Button';
import {Icon} from '@astryxdesign/core/Icon';
import {Badge} from '@astryxdesign/core/Badge';
import {Card} from '@astryxdesign/core/Card';
import {List, ListItem} from '@astryxdesign/core/List';
import {ArrowsRightLeftIcon, ChevronRightIcon, PlusCircleIcon} from '@heroicons/react/24/outline';
import {useVault} from '../app/vault';
import type {FamilyCard} from '../vault/families';
import {t} from '../i18n';

/** A family's name for the switch: its own name, or its place on this phone if it has none yet. */
export function familyLabel(families: FamilyCard[], f: FamilyCard, name = f.name): string {
  return name.trim() || t('Family Potli {n}', {n: families.findIndex(x => x.db === f.db) + 1});
}

/** The other family Potlis on this phone that are set up, to switch to. */
export function otherFamilies(families: FamilyCard[]): FamilyCard[] {
  return families.filter(f => f.isSetUp && !f.isOpen);
}

/**
 * Lock screen: once this phone holds two families or more, one button for each
 * other family. With one family nothing shows, so the lock screen looks as before.
 */
export function OpenOtherFamily() {
  const v = useVault();
  const others = otherFamilies(v.families);
  if (!others.length) return null;
  return (
    <VStack gap={3} width="100%">
      {others.map(f => (
        <Button key={f.db} label={t('Open {name}', {name: familyLabel(v.families, f)})} size="lg" width="100%" icon={<Icon icon={ArrowsRightLeftIcon} />} onClick={() => v.switchFamily(f.db)} />
      ))}
    </VStack>
  );
}

/**
 * Settings: the family Potlis on this phone, and adding another (like the in-laws').
 * Each family keeps its own password, keys and Google Drive copy.
 */
export function FamiliesOnThisPhone({openName, isInCard = false}: {openName: string; isInCard?: boolean}) {
  const v = useVault();
  const [isBusy, setBusy] = useState(false);
  const open = v.families.find(f => f.isOpen);
  const others = otherFamilies(v.families);
  const body = (
    <VStack gap={3}>
      <Heading level={isInCard ? 3 : 2}>{t('Family Potlis on this phone')}</Heading>
      {others.length && open ? (
        <>
          <Text color="secondary">{t('Each family has its own password. Tap a family to lock this one and open it.')}</Text>
          <List density="spacious">
            <ListItem label={<Text size="lg" weight="semibold">{familyLabel(v.families, open, openName)}</Text>} description={open.member} endContent={<Badge variant="success" label={t('Open now')} />} />
            {others.map(f => (
              <ListItem key={f.db} label={<Text size="lg" weight="semibold">{familyLabel(v.families, f)}</Text>} description={f.member} endContent={<Icon icon={ChevronRightIcon} />} onClick={() => v.switchFamily(f.db)} />
            ))}
          </List>
        </>
      ) : (
        <Text color="secondary">{t('Keep another family\'s Potli on this phone too, like your in-laws\'. Each family has its own password and its own copy in Google Drive.')}</Text>
      )}
      <Button
        label={t('Add another family\'s Potli')}
        size="lg"
        width="100%"
        icon={<Icon icon={PlusCircleIcon} />}
        isLoading={isBusy}
        onClick={() => {
          setBusy(true);
          void v.addAnotherFamily().catch(() => setBusy(false));
        }}
      />
    </VStack>
  );
  // Inside Settings' Advanced settings card it is one section of that card, never a card inside a card.
  return isInCard ? body : <Card padding={4}>{body}</Card>;
}
