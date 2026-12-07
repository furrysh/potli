import {Card} from '@astryxdesign/core/Card';
import {useState} from 'react';
import {VStack} from '@astryxdesign/core/VStack';
import {Heading} from '@astryxdesign/core/Heading';
import {Text} from '@astryxdesign/core/Text';
import {Button} from '@astryxdesign/core/Button';
import {Banner} from '@astryxdesign/core/Banner';
import {Divider} from '@astryxdesign/core/Divider';
import {Icon} from '@astryxdesign/core/Icon';
import {List, ListItem} from '@astryxdesign/core/List';
import {MetadataList, MetadataListItem} from '@astryxdesign/core/MetadataList';
import {ChevronRightIcon, FingerPrintIcon, TrashIcon, InformationCircleIcon, CloudIcon, SunIcon, MoonIcon, DevicePhoneMobileIcon} from '@heroicons/react/24/outline';
import {Screen} from '../components/Screen';
import {useNav} from '../app/nav';
import {useStore} from '../app/store';
import {checkFamilyCopy} from '../logic/rollback';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {useLook, type LookMode} from '../app/look';

declare const __BUILD_ID__: string;
export const APP_VERSION = '0.1.0';

export function Settings() {
  const nav = useNav();
  const {familyCopy, lastSeenCopy, items, injectFakeDevice} = useStore();
  const [update, setUpdate] = useState<'none' | 'offered' | 'later'>('none');
  const [olderCopy, setOlderCopy] = useState<number | null>(null);
  const look = useLook();
  const binCount = items.filter(i => i.inBin).length;

  return (
    <Screen title="Settings">
      <Card padding={3}>
      <List hasDividers density="spacious">
        <ListItem
          startContent={<Icon icon={FingerPrintIcon} size="lg" />}
          label={<Text size="lg" weight="semibold">Phone check</Text>}
          description="Can this phone use a fingerprint?"
          endContent={<Icon icon={ChevronRightIcon} />}
          onClick={() => nav.go({name: 'phoneCheck'})}
        />
        <ListItem
          startContent={<Icon icon={TrashIcon} size="lg" />}
          label={<Text size="lg" weight="semibold">Bin</Text>}
          description={binCount ? `${binCount} deleted, kept for 30 days` : 'Empty'}
          endContent={<Icon icon={ChevronRightIcon} />}
          onClick={() => nav.go({name: 'bin'})}
        />
        <ListItem
          startContent={<Icon icon={InformationCircleIcon} size="lg" />}
          label={<Text size="lg" weight="semibold">About Potli</Text>}
          endContent={<Icon icon={ChevronRightIcon} />}
          onClick={() => nav.go({name: 'about'})}
        />
      </List>
      </Card>

      <Divider />
      <VStack gap={3}>
        <Heading level={2}>How Potli looks</Heading>
        <SegmentedControl label="How Potli looks" size="lg" layout="fill" value={look.mode} onChange={v => look.setMode(v as LookMode)}>
          <SegmentedControlItem value="light" label="Light" icon={<Icon icon={SunIcon} />} />
          <SegmentedControlItem value="dark" label="Dark" icon={<Icon icon={MoonIcon} />} />
          <SegmentedControlItem value="system" label="Phone" icon={<Icon icon={DevicePhoneMobileIcon} />} />
        </SegmentedControl>
      </VStack>

      <Divider />
      <VStack gap={3}>
        <Heading level={2}>Family copy in Google Drive</Heading>
        <MetadataList>
          <MetadataListItem label="Status" icon={<Icon icon={CloudIcon} />}>
            <Text size="lg">Up to date (practice: Drive is not connected)</Text>
          </MetadataListItem>
          <MetadataListItem label="Copy number">
            <Text size="lg">{familyCopy}</Text>
          </MetadataListItem>
        </MetadataList>
        {olderCopy !== null && (
          <Banner
            status="warning"
            title={`An older family copy (number ${olderCopy}) was found in Google Drive and ignored.`}
            description={`This phone has already seen copy ${lastSeenCopy}. Someone may have put an old copy back, or the copy was damaged. Nothing on this phone changed.`}
          />
        )}
      </VStack>

      <Divider />
      <VStack gap={3}>
        <Heading level={2}>App version</Heading>
        <MetadataList>
          <MetadataListItem label="Version">
            <Text size="lg">{APP_VERSION} (practice)</Text>
          </MetadataListItem>
          <MetadataListItem label="Fingerprint">
            <Text size="lg" hasTabularNumbers>{__BUILD_ID__}</Text>
          </MetadataListItem>
        </MetadataList>
        <Text type="supporting" color="secondary">
          In the working version this is checked against the fingerprint Furrysh publishes for each release, so a changed website shows a warning here.
        </Text>
        {update === 'offered' ? (
          <Banner
            status="info"
            title="New version 0.1.1 is ready. Install it?"
            description="Only install if you expected an update. Its fingerprint matches the published release."
            endContent={<Button label="Later" onClick={() => setUpdate('later')} />}
          />
        ) : (
          <Button label="Check for a new version" size="lg" width="100%" onClick={() => setUpdate('offered')} />
        )}
      </VStack>

      <Divider />
      <VStack gap={3}>
        <Heading level={2}>Safety checks (practice)</Heading>
        <Text color="secondary">Try what Potli does when someone tampers with the family copy in Google Drive.</Text>
        <Button
          label="Pretend Drive has an older copy"
          size="lg"
          width="100%"
          onClick={() => {
            const old = familyCopy - 7;
            if (checkFamilyCopy(lastSeenCopy, old) === 'older') setOlderCopy(old);
          }}
        />
        <Button
          label="Pretend someone sneaks in a laptop"
          size="lg"
          width="100%"
          onClick={() => {
            injectFakeDevice();
            nav.go({name: 'family'});
          }}
        />
      </VStack>
    </Screen>
  );
}
