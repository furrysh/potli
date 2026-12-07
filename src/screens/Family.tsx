import {HStack} from '@astryxdesign/core/HStack';
import {Card} from '@astryxdesign/core/Card';
import {useState} from 'react';
import {VStack} from '@astryxdesign/core/VStack';
import {Heading} from '@astryxdesign/core/Heading';
import {Text} from '@astryxdesign/core/Text';
import {Button} from '@astryxdesign/core/Button';
import {Banner} from '@astryxdesign/core/Banner';
import {Avatar} from '@astryxdesign/core/Avatar';
import {Divider} from '@astryxdesign/core/Divider';
import {Icon} from '@astryxdesign/core/Icon';
import {List, ListItem} from '@astryxdesign/core/List';
import {AlertDialog} from '@astryxdesign/core/AlertDialog';
import {Collapsible} from '@astryxdesign/core/Collapsible';
import {createSwipe} from '@astryxdesign/core/Swipe';
import {DevicePhoneMobileIcon, ComputerDesktopIcon, PlusIcon, ShieldCheckIcon, ShieldExclamationIcon} from '@heroicons/react/24/outline';
import {Screen} from '../components/Screen';
import {useNav} from '../app/nav';
import {useDeviceLogCheck, useStore} from '../app/store';
import {ME, members, memberName, type Device} from '../data/fakeFamily';

export function Family() {
  const nav = useNav();
  const {devices, deviceLog, removeDevice} = useStore();
  const check = useDeviceLogCheck();
  const [removing, setRemoving] = useState<Device | null>(null);
  // Swipe left on a phone to remove it; the button on the row does the same.
  const swipe = createSwipe({
    trailing: [{id: 'remove', label: 'Remove', variant: 'destructive', onActivate: ({itemKey}) => setRemoving(devices.find(d => d.id === itemKey) ?? null)}],
  });

  return (
    <Screen title="Family and phones" loadingKey="family">
      {check.ok ? (
        <Banner status="success" icon={<Icon icon={ShieldCheckIcon} />} title="Every phone here was added by a family member, in person." />
      ) : (
        <Banner
          status="error"
          icon={<Icon icon={ShieldExclamationIcon} />}
          title={`"${deviceLog[check.badIndex].deviceName}" was not added by a family member.`}
          description="Potli is ignoring it and has shared nothing with it. Someone may have tried to sneak a device in through Google Drive."
        />
      )}

      {members.map(m => {
        const mine = devices.filter(d => d.memberId === m.id);
        return (
          <Card key={m.id} padding={3}>
            <VStack gap={2}>
            <HStack gap={3} vAlign="center">
              <Avatar name={m.name} size="lg" tooltip={false} />
              <VStack gap={0}>
                <Heading level={2}>{m.id === ME ? `${m.name} (you)` : m.name}</Heading>
                <Text type="supporting" color="secondary">
                  {m.caretakerId ? `No phone. ${memberName(m.caretakerId)} helps.` : m.relation}
                </Text>
              </VStack>
            </HStack>
            {mine.length > 0 && (
              <List hasDividers density="spacious">
                {mine.map(d => (
                  <ListItem
                    key={d.id}
                    itemKey={d.id}
                    swipe={d.id === 'iphone' ? undefined : swipe}
                    startContent={<Icon icon={d.kind === 'Laptop' ? ComputerDesktopIcon : DevicePhoneMobileIcon} size="lg" />}
                    label={<Text size="lg">{d.name}</Text>}
                    description={`Used ${d.lastUsed.toLowerCase()}`}
                    endContent={
                      d.memberId === ME && d.id === 'iphone' ? (
                        <Text type="supporting">This phone</Text>
                      ) : (
                        <Button label="Remove" variant="destructive" onClick={() => setRemoving(d)} />
                      )
                    }
                  />
                ))}
              </List>
            )}
          </VStack>
            </Card>
        );
      })}
      <Divider />
      <Button label="Add a phone or laptop" variant="primary" size="lg" width="100%" icon={<Icon icon={PlusIcon} />} onClick={() => nav.go({name: 'addPhone'})} />

      <Collapsible defaultIsOpen={false} trigger={<Text weight="semibold">Phone history (who added each phone)</Text>}>
        <List hasDividers>
          {deviceLog.map(e => (
            <ListItem
              key={e.index}
              itemKey={e.index}
              label={`${e.action === 'add' ? 'Added' : 'Removed'}: ${e.deviceName}`}
              description={
                e.approvedBy === null
                  ? `${e.when} · first phone of the family`
                  : `${e.when} · OK given by ${deviceLog.find(x => x.deviceId === e.approvedBy)?.deviceName ?? 'an unknown device'}${e.checkedInPerson ? ', words checked in person' : ''}`
              }
            />
          ))}
        </List>
      </Collapsible>

      {removing && (
        <AlertDialog
          isOpen
          onOpenChange={o => !o && setRemoving(null)}
          title={`Remove ${removing.name}?`}
          description="It will not be able to open anything again, even if someone guesses the password. Potli will change the family key on every other phone."
          actionLabel="Remove it"
          cancelLabel="Keep it"
          onAction={() => {
            removeDevice(removing.id);
            setRemoving(null);
            nav.go({name: 'removed', deviceName: removing.name, memberId: removing.memberId});
          }}
        />
      )}
    </Screen>
  );
}
