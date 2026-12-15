import {useState} from 'react';
import {VStack} from '@astryxdesign/core/VStack';
import {HStack} from '@astryxdesign/core/HStack';
import {Card} from '@astryxdesign/core/Card';
import {Heading} from '@astryxdesign/core/Heading';
import {Text} from '@astryxdesign/core/Text';
import {Button} from '@astryxdesign/core/Button';
import {Banner} from '@astryxdesign/core/Banner';
import {Badge} from '@astryxdesign/core/Badge';
import {Icon} from '@astryxdesign/core/Icon';
import {List, ListItem} from '@astryxdesign/core/List';
import {AlertDialog} from '@astryxdesign/core/AlertDialog';
import {ClickableCard} from '@astryxdesign/core/ClickableCard';
import {StackItem} from '@astryxdesign/core/Stack';
import {CheckCircleIcon} from '@heroicons/react/24/solid';
import {ArrowTopRightOnSquareIcon, ChevronRightIcon, DevicePhoneMobileIcon} from '@heroicons/react/24/outline';
import {Screen} from '../components/Screen';
import {useStore} from '../app/store';
import {useSync} from '../app/sync';
import {useNav} from '../app/nav';
import {useLostPhoneList} from '../components/useLostPhoneList';
import {memberName} from '../app/family';
import {itemName} from '../components/itemMeta';
import {FIXED_STEPS, markDone, newLostPhoneList, stepsLeft} from '../logic/lostPhone';
import type {ActiveDevice} from '../logic/deviceLog';
import type {Item} from '../logic/types';
import {t} from '../i18n';

/** Google's and Apple's own pages for a lost phone (typed here, never taken from anything read). */
const FIND_ANDROID = 'https://www.google.com/android/find';
const FIND_IPHONE = 'https://www.icloud.com/find';
const GOOGLE_DEVICES = 'https://myaccount.google.com/device-activity';

function openPage(url: string) {
  window.open(url, '_blank', 'noopener');
}

/**
 * Lost phone help (Kshitij, 15 Dec: Potli does the work). Pick the phone, and Potli
 * takes it out of the family (it can't open anything added from then on), then
 * lists what is left outside Potli, built from the family's own entries.
 */
export function LostPhone() {
  const {devices, items, thisDeviceId} = useStore();
  const sync = useSync();
  const nav = useNav();
  const [list, saveList] = useLostPhoneList();
  const [isPicking, setPicking] = useState(false);
  const [asking, setAsking] = useState<ActiveDevice | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const others = devices.filter(d => d.deviceId !== thisDeviceId);

  const takeOut = async (d: ActiveDevice) => {
    setAsking(null);
    setProblem(null);
    if (!(await sync.removePhone(d.deviceId))) {
      setProblem(t('Could not take {deviceName} out. Try again.', {deviceName: d.deviceName}));
      return;
    }
    await saveList(newLostPhoneList(d.deviceName, memberName(d.memberId), items));
    setPicking(false);
  };

  const left = list ? stepsLeft(list, items) : [];
  const done = (step: string) => !!list && !left.includes(step);
  const tick = (step: string) => list && void saveList(markDone(list, step));
  const entries = list ? list.steps.filter(s => !(FIXED_STEPS as readonly string[]).includes(s)).map(id => items.find(i => i.id === id && !i.inBin)).filter((i): i is Item => !!i) : [];

  const step = (id: string, title: string, description: string, link?: {label: string; url: string}) => (
    <Card key={id} padding={4}>
      <VStack gap={3}>
        <HStack gap={3} vAlign="start">
          {done(id) && <Icon icon={CheckCircleIcon} color="success" size="lg" aria-label={t('Done')} />}
          <StackItem size="fill">
            <VStack gap={1}>
              <Heading level={2}>{title}</Heading>
              <Text color="secondary">{description}</Text>
            </VStack>
          </StackItem>
        </HStack>
        {link && !done(id) && <Button label={link.label} size="lg" width="100%" icon={<Icon icon={ArrowTopRightOnSquareIcon} />} onClick={() => openPage(link.url)} />}
        {!done(id) && <Button label={t('Mark as done')} variant="ghost" size="lg" width="100%" onClick={() => tick(id)} />}
      </VStack>
    </Card>
  );

  if (!list || isPicking)
    return (
      <Screen title={t('A phone is lost')}>
        <Text size="lg">{t('Which phone is lost? Potli takes it out of the family at once. If Potli is opened on it again, it erases itself there.')}</Text>
        {problem && <Banner status="error" title={problem} />}
        {others.length ? (
          <VStack gap={3}>
            {others.map(d => (
              <ClickableCard key={d.deviceId} label={d.deviceName} variant="muted" onClick={() => setAsking(d)} padding={4}>
                <HStack gap={3} vAlign="center">
                  <Icon icon={DevicePhoneMobileIcon} size="lg" color="accent" />
                  <StackItem size="fill">
                    <VStack gap={0.5}>
                      <Text size="lg" weight="semibold">{d.deviceName}</Text>
                      <Text color="secondary">{memberName(d.memberId)}</Text>
                    </VStack>
                  </StackItem>
                  <Icon icon={ChevronRightIcon} color="secondary" />
                </HStack>
              </ClickableCard>
            ))}
          </VStack>
        ) : (
          <Banner status="info" title={t('This is the only phone in the family.')} description={t('If this phone is ever lost, a family member takes it out from their own phone.')} />
        )}
        {list && <Button label={t('Back to the list for {deviceName}', {deviceName: list.deviceName})} variant="ghost" size="lg" width="100%" onClick={() => setPicking(false)} />}
        <AlertDialog
          isOpen={!!asking}
          onOpenChange={open => !open && setAsking(null)}
          title={asking ? t('Take {deviceName} out of the family?', {deviceName: asking.deviceName}) : ''}
          description={asking ? t('{owner}\'s phone leaves the family. If Potli is opened on it again, it erases itself there.', {owner: memberName(asking.memberId)}) : ''}
          actionLabel={t('Take it out')}
          cancelLabel={t('Cancel')}
          onAction={() => asking && void takeOut(asking)}
        />
      </Screen>
    );

  return (
    <Screen title={t('A phone is lost')}>
      <Banner status="success" title={t('{deviceName} is out of the family.', {deviceName: list.deviceName})} description={t('Its lock still guards what it held, but change the PINs and passwords below to be safe.')} />
      {left.length ? (
        <Text size="lg" weight="semibold">{left.length === 1 ? t('1 thing left to do') : t('{n} things left to do', {n: left.length})}</Text>
      ) : (
        <Banner status="success" title={t('All done. The family is safe.')} />
      )}
      {step('sim', t('Block the SIM'), t('Call the mobile company from another phone. Keep the number: they give a new SIM with it.'))}
      {list.isIphone
        ? step('find', t('Lock the phone from far away'), t('Sign in with the Apple account of that phone. You can make it ring, lock it, or erase it.'), {label: t('Open Find My iPhone'), url: FIND_IPHONE})
        : step('find', t('Lock the phone from far away'), t('Sign in with the Google account of that phone. You can make it ring, lock it, or erase it.'), {label: t('Open Find My Device'), url: FIND_ANDROID})}
      {step('google', t('Sign the phone out of Google'), t('Sign in with the Google account of that phone, choose the phone, and press Sign out.'), {label: t('Open Google account'), url: GOOGLE_DEVICES})}
      {entries.length > 0 && (
        <Card padding={4}>
          <VStack gap={3}>
            <Heading level={2}>{t('Change these PINs and passwords')}</Heading>
            <Text color="secondary">{t('That phone could see them. Change each one at the bank or website, then save the new one in Potli.')}</Text>
            <List density="spacious">
              {entries.map(i => (
                <ListItem
                  key={i.id}
                  itemKey={i.id}
                  label={<Text size="lg">{itemName(i)}</Text>}
                  endContent={done(i.id) ? <Badge variant="success" label={t('Done')} /> : <Button label={t('Done')} onClick={() => tick(i.id)} />}
                />
              ))}
            </List>
          </VStack>
        </Card>
      )}
      {!left.length && <Button label={t('Close this list')} variant="primary" size="lg" width="100%" onClick={() => void saveList(null).then(() => nav.back())} />}
      <Button label={t('Another phone is lost')} variant="ghost" size="lg" width="100%" onClick={() => setPicking(true)} />
    </Screen>
  );
}
