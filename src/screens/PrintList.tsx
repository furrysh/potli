import {VStack} from '@astryxdesign/core/VStack';
import {Card} from '@astryxdesign/core/Card';
import {Heading} from '@astryxdesign/core/Heading';
import {Text} from '@astryxdesign/core/Text';
import {Button} from '@astryxdesign/core/Button';
import {Icon} from '@astryxdesign/core/Icon';
import {MetadataList, MetadataListItem} from '@astryxdesign/core/MetadataList';
import {PrinterIcon} from '@heroicons/react/24/outline';
import {Screen} from '../components/Screen';
import {TYPE_LABEL} from '../components/itemMeta';
import {REGISTER_TYPES} from '../logic/dueText';
import {useStore} from '../app/store';
import {memberName} from '../app/family';
import {shownChoice} from './add/forms';
import {t} from '../i18n';
import {useEffect, useRef, useState} from 'react';
import {useLook} from '../app/look';

/**
 * Plan item 5: one person's accounts, policies, nominees and where papers are kept,
 * in large print for the paper file at home. Only what the family can already see
 * on each entry is printed. PINs and passwords are never on it.
 */
export function PrintList({memberId}: {memberId: string}) {
  const {items} = useStore();
  const name = memberName(memberId);
  const mine = items
    .filter(i => !i.inBin && i.ownerId === memberId && REGISTER_TYPES.includes(i.type))
    .sort((a, b) => REGISTER_TYPES.indexOf(a.type) - REGISTER_TYPES.indexOf(b.type));

  // While printing, the paper gets only the list: no Back, look switch, Lock or Print
  // button, and dark ink on white even when the phone uses the dark look (UI audit, 14 Dec).
  const look = useLook();
  const [paper, setPaper] = useState<{mode: typeof look.mode} | null>(null);
  const setLook = useRef(look.setMode);
  useEffect(() => {
    setLook.current = look.setMode;
  });
  useEffect(() => {
    if (!paper) return;
    const done = () => {
      setLook.current(paper.mode);
      setPaper(null);
    };
    window.addEventListener('afterprint', done, {once: true});
    const frame = requestAnimationFrame(() => window.print());
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('afterprint', done);
    };
  }, [paper]);
  const printNow = () => {
    setPaper({mode: look.mode});
    if (look.isDark) look.setMode('light');
  };

  return (
    <Screen title={t('Large-print list for {name}', {name})} isPaper={!!paper}>
      <Text size="lg">{t('PINs and passwords are never printed. Keep this paper with the family papers at home.')}</Text>
      {!paper && <Button label={t('Print')} variant="primary" size="lg" width="100%" icon={<Icon icon={PrinterIcon} />} onClick={printNow} />}
      {mine.length === 0 && <Text size="lg">{t('Nothing saved for {name} yet.', {name})}</Text>}
      {mine.map(i => (
        <Card key={i.id} padding={4}>
          <VStack gap={3}>
            <VStack gap={1}>
              <Heading level={2}>{i.title}</Heading>
              <Text size="lg" color="secondary">{t(TYPE_LABEL[i.type])}</Text>
            </VStack>
            {i.facts.length > 0 && (
              <MetadataList label={{position: 'top'}}>
                {i.facts.map(([k, v]) => (
                  <MetadataListItem key={k} label={t(k)}>
                    <Text size="xl" weight="semibold">{shownChoice(v)}</Text>
                  </MetadataListItem>
                ))}
              </MetadataList>
            )}
          </VStack>
        </Card>
      ))}
    </Screen>
  );
}
