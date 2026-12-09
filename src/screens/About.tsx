import {VStack} from '@astryxdesign/core/VStack';
import {Heading} from '@astryxdesign/core/Heading';
import {Text} from '@astryxdesign/core/Text';
import {Center} from '@astryxdesign/core/Center';
import {Card} from '@astryxdesign/core/Card';
import {Screen} from '../components/Screen';
import {APP_VERSION} from '../app/version';
import {useLook} from '../app/look';

export function About() {
  // Logos are drawn in black ink: on a dark screen use the versions made for dark backgrounds.
  const {isDark} = useLook();
  return (
    <Screen title="About Potli">
      <Center>
        <img src={isDark ? 'brand/potli-logo-english-on-dark.svg' : 'brand/potli-logo-english.svg'} alt="Potli, family locker by Furrysh" width={260} />
      </Center>
      <VStack gap={2}>
        <Heading level={2}>The family locker by Furrysh</Heading>
        <Text>Potli keeps your family’s PINs, passwords and the list of what you own in one place. It is locked on your own phones before a copy goes to your family’s Google Drive, so nobody outside the family can read it, including Furrysh.</Text>
      </VStack>
      <Card padding={4}>
        <VStack gap={2}>
          <Heading level={3}>Need help setting up?</Heading>
          <Text>Furrysh can sit with your parents on a video call and set everything up with them. Paid help, booked once.</Text>
        </VStack>
      </Card>
      <Card padding={4}>
      <VStack gap={3} hAlign="center">
        <Text color="secondary" justify="center">Made by</Text>
        <img src={isDark ? 'brand/furrysh-logo-on-dark.png' : 'brand/furrysh-logo.png'} alt="Furrysh" width={200} />
        <Text color="secondary" justify="center">Version {APP_VERSION}, test version. Free and open-source code.</Text>
      </VStack>
      </Card>
    </Screen>
  );
}
