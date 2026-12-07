import {Heading} from '@astryxdesign/core/Heading';
import {Text} from '@astryxdesign/core/Text';
import {LockFrame} from '../components/LockFrame';

/** Shown when this browser blocks the storage Potli needs (for example a private window). */
export function Broken() {
  return (
    <LockFrame>
      <img src="brand/potli-mark-dark.svg" alt="" width={120} height={120} />
      <Heading level={1} justify="center">
        Potli cannot open in this window
      </Heading>
      <Text justify="center">
        This browser did not let Potli start. Update the browser, and open Potli in a normal window, not a private or incognito one.
      </Text>
    </LockFrame>
  );
}
