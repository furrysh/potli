import {Layout} from '@astryxdesign/core/Layout';
import {Center} from '@astryxdesign/core/Center';
import {VStack} from '@astryxdesign/core/VStack';
import {Text} from '@astryxdesign/core/Text';

/** Opening screen: Potli in the middle, "by Furrysh" at the bottom (brand rule). */
export function Splash() {
  return (
    <Layout height="auto">
    <Center height="100dvh" padding={6}>
      <VStack gap={10} hAlign="center">
        <img src="brand/potli-logo-english.svg" alt="Potli, family locker by Furrysh" width={280} />
        <Text type="supporting" color="secondary">
          by Furrysh
        </Text>
      </VStack>
    </Center>
    </Layout>
  );
}
