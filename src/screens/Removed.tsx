import {useState} from 'react';
import {VStack} from '@astryxdesign/core/VStack';
import {Heading} from '@astryxdesign/core/Heading';
import {Text} from '@astryxdesign/core/Text';
import {Button} from '@astryxdesign/core/Button';
import {Banner} from '@astryxdesign/core/Banner';
import {CheckboxList, CheckboxListItem} from '@astryxdesign/core/CheckboxList';
import {Screen} from '../components/Screen';
import {useNav} from '../app/nav';
import {useStore} from '../app/store';
import {itemName} from '../components/itemMeta';
import {ME, memberName} from '../data/fakeFamily';

/**
 * Review F6: removing a phone changes the family key and locks everything
 * again, but a lost phone may remember what it already showed. So Potli lists
 * the PINs worth changing for that person.
 */
export function Removed({deviceName, memberId}: {deviceName: string; memberId: string}) {
  const nav = useNav();
  const {items} = useStore();
  const [done, setDone] = useState<string[]>([]);
  const live = items.filter(i => !i.inBin);
  const toChange = live.filter(i => i.ownerId === memberId && i.secrets.some(s => s.kind === 'pin' || s.kind === 'password'));

  return (
    <Screen title="Phone removed">
      <Banner status="success" title={`${deviceName} is removed`} description={`New family key made. ${live.length} items locked again with it. ${deviceName} cannot open anything new.`} />
      <VStack gap={2}>
        <Heading level={2}>To be extra safe, change these</Heading>
        <Text color="secondary">
          The lost phone may still remember what it showed before it was removed. Change {memberId === ME ? 'your' : `${memberName(memberId)}'s`} PINs and passwords below, then tick them off.
        </Text>
      </VStack>
      <CheckboxList label={memberId === ME ? 'Your PINs and passwords' : `${memberName(memberId)}'s PINs and passwords`} value={done} onChange={setDone} hasDividers density="spacious">
        {toChange.map(i => (
          <CheckboxListItem key={i.id} value={i.id} label={itemName(i)} description={i.secrets.length === 1 ? `Change the ${i.secrets[0].label}` : `Change all ${i.secrets.length}`} />
        ))}
      </CheckboxList>
      <Text type="supporting" color="secondary">
        If the phone’s Google account may be in the wrong hands, also remove it from the shared Potli folder in Google Drive. Potli will show you how in the working version.
      </Text>
      <Button label="Done" variant="primary" size="lg" width="100%" onClick={nav.reset} />
    </Screen>
  );
}
