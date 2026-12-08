import {VStack} from '@astryxdesign/core/VStack';
import {Heading} from '@astryxdesign/core/Heading';
import {Text} from '@astryxdesign/core/Text';
import {LockFrame} from '../components/LockFrame';
import {APP_VERSION} from '../app/version';

/**
 * Opening screen. Same silk band as the welcome and lock screens, with the mark made for
 * dark backgrounds, so it reads the same whether the phone is in light or dark mode.
 */
export function Splash() {
  return (
    <LockFrame>
      <img src="brand/potli-mark-dark.svg" alt="" width={150} height={150} />
      <VStack gap={1} hAlign="center">
        <Heading level={1} justify="center">
          Potli
        </Heading>
        <Text color="secondary" justify="center">
          family locker by Furrysh
        </Text>
        <Text color="secondary" justify="center">
          Version {APP_VERSION}
        </Text>
      </VStack>
    </LockFrame>
  );
}
