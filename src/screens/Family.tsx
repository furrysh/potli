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
import {TextInput} from '@astryxdesign/core/TextInput';
import {List, ListItem} from '@astryxdesign/core/List';
import {Collapsible} from '@astryxdesign/core/Collapsible';
import {DevicePhoneMobileIcon, PlusIcon, ShieldCheckIcon, ShieldExclamationIcon, UserPlusIcon} from '@heroicons/react/24/outline';
import {Screen} from '../components/Screen';
import {useStore} from '../app/store';
import {memberName} from '../app/family';

function when(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString(undefined, {day: 'numeric', month: 'short', year: 'numeric'});
}

function newMemberId(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(9)), b => b.toString(16).padStart(2, '0')).join('');
}

export function Family() {
  const {members, devices, deviceLog, logProblem, me, thisDeviceId, saveMembers} = useStore();
  const [isAdding, setAdding] = useState(false);
  const [isPhoneNote, setPhoneNote] = useState(false);
  const [name, setName] = useState('');
  const [relation, setRelation] = useState('');

  const addManaged = async () => {
    if (!name.trim()) return;
    if (await saveMembers([...members, {id: newMemberId(), name: name.trim(), relation: relation.trim(), caretakerId: me}])) {
      setName('');
      setRelation('');
      setAdding(false);
    }
  };

  return (
    <Screen title="Family and phones" loadingKey="family">
      {logProblem === null ? (
        <Banner status="success" icon={<Icon icon={ShieldCheckIcon} />} title="Every phone here was added by a family member." />
      ) : (
        <Banner
          status="error"
          icon={<Icon icon={ShieldExclamationIcon} />}
          title={`"${deviceLog[logProblem].deviceName}" was not added by a family member.`}
          description="Potli is ignoring it and has shared nothing with it."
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
                  <Heading level={2}>{m.id === me ? `${m.name} (you)` : m.name}</Heading>
                  <Text type="supporting" color="secondary">
                    {m.caretakerId ? `No phone. ${memberName(m.caretakerId)} helps.` : m.relation || 'Family member'}
                  </Text>
                </VStack>
              </HStack>
              {mine.length > 0 && (
                <List hasDividers density="spacious">
                  {mine.map(d => (
                    <ListItem
                      key={d.deviceId}
                      itemKey={d.deviceId}
                      startContent={<Icon icon={DevicePhoneMobileIcon} size="lg" />}
                      label={<Text size="lg">{d.deviceName}</Text>}
                      endContent={d.deviceId === thisDeviceId ? <Text type="supporting">This phone</Text> : undefined}
                    />
                  ))}
                </List>
              )}
            </VStack>
          </Card>
        );
      })}

      {isAdding ? (
        <Card padding={3}>
          <VStack gap={3}>
            <Heading level={2}>Add someone without a phone</Heading>
            <Text color="secondary">For example a grandparent. You will look after their entries, and the whole family can see them.</Text>
            <TextInput label="Their name" value={name} onChange={setName} size="lg" hasAutoFocus />
            <TextInput label="They are the family's…" placeholder="Grandfather" value={relation} onChange={setRelation} size="lg" isOptional />
            <Button label="Add them" variant="primary" size="lg" width="100%" isDisabled={!name.trim()} onClick={addManaged} />
            <Button label="Cancel" variant="ghost" size="lg" width="100%" onClick={() => setAdding(false)} />
          </VStack>
        </Card>
      ) : (
        <Button label="Add someone without a phone" size="lg" width="100%" icon={<Icon icon={UserPlusIcon} />} onClick={() => setAdding(true)} />
      )}
      <Divider />
      <Button label="Add a phone or laptop" variant="primary" size="lg" width="100%" icon={<Icon icon={PlusIcon} />} onClick={() => setPhoneNote(true)} />
      {isPhoneNote && (
        <Banner
          status="info"
          title="Coming in the next update"
          description="Adding family phones needs the family copy in Google Drive, which is being built now."
          isDismissable
          onDismiss={() => setPhoneNote(false)}
        />
      )}

      <Collapsible defaultIsOpen={false} trigger={<Text weight="semibold">Phone history (who added each phone)</Text>}>
        <List hasDividers>
          {deviceLog.map(e => (
            <ListItem
              key={e.index}
              itemKey={e.index}
              label={`${e.action === 'add' ? 'Added' : 'Removed'}: ${e.deviceName}`}
              description={
                e.approvedBy === null
                  ? `${when(e.when)} · first phone of the family`
                  : `${when(e.when)} · OK given by ${deviceLog.find(x => x.deviceId === e.approvedBy)?.deviceName ?? 'an unknown device'}${e.checkedInPerson ? ', words checked in person' : ''}`
              }
            />
          ))}
        </List>
      </Collapsible>
    </Screen>
  );
}
