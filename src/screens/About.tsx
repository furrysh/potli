import {VStack} from '@astryxdesign/core/VStack';
import {Heading} from '@astryxdesign/core/Heading';
import {Text} from '@astryxdesign/core/Text';
import {Center} from '@astryxdesign/core/Center';
import {Divider} from '@astryxdesign/core/Divider';
import {Screen} from '../components/Screen';
import {APP_VERSION} from './Settings';

export function About() {
  return (
    <Screen title="About Potli">
      <Center>
        <img src="brand/potli-logo-english.svg" alt="Potli, family locker by Furrysh" width={260} />
      </Center>
      <VStack gap={2}>
        <Heading level={2}>The family locker by Furrysh</Heading>
        <Text>Potli keeps your family’s PINs, passwords and the list of what you own in one place. It is locked on your own phones before a copy goes to your family’s Google Drive, so nobody outside the family can read it, including Furrysh.</Text>
      </VStack>
      <Divider />
      <VStack gap={2}>
        <Heading level={3}>Need help setting up?</Heading>
        <Text>Furrysh can sit with your parents on a video call and set everything up with them. Paid help, booked once.</Text>
      </VStack>
      <Divider />
      <VStack gap={1}>
        <Text type="supporting" color="secondary">Version {APP_VERSION}, practice copy. Free and open-source code.</Text>
        <Text type="supporting" color="secondary">Made by Furrysh.</Text>
      </VStack>
    </Screen>
  );
}
