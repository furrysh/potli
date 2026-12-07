import {HStack} from '@astryxdesign/core/HStack';
import {useMemo, useState} from 'react';
import {VStack} from '@astryxdesign/core/VStack';
import {Heading} from '@astryxdesign/core/Heading';
import {Text} from '@astryxdesign/core/Text';
import {Button} from '@astryxdesign/core/Button';
import {Banner} from '@astryxdesign/core/Banner';
import {Card} from '@astryxdesign/core/Card';
import {Center} from '@astryxdesign/core/Center';
import {Grid} from '@astryxdesign/core/Grid';
import {Selector} from '@astryxdesign/core/Selector';
import {Icon} from '@astryxdesign/core/Icon';
import {CheckCircleIcon} from '@heroicons/react/24/outline';
import {Screen} from '../components/Screen';
import {useNav} from '../app/nav';
import {useStore} from '../app/store';
import {members} from '../data/fakeFamily';
import {sixWords} from '../logic/sixWords';

/** Practice QR: a pattern drawn from the invite secret (real app: an actual QR code). */
function PracticeQr({secret}: {secret: Uint8Array}) {
  const n = 21;
  const cells: Array<[number, number]> = [];
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const finder = (x < 7 && y < 7) || (x >= n - 7 && y < 7) || (x < 7 && y >= n - 7);
      const on = finder
        ? Math.max(Math.abs((x % (n - 7)) - 3), Math.abs((y % (n - 7)) - 3)) !== 2
        : ((secret[(x * 7 + y * 3) % secret.length] >> ((x + y) % 8)) & 1) === 1;
      if (on) cells.push([x, y]);
    }
  return (
    <svg viewBox={`-2 -2 ${n + 4} ${n + 4}`} width={240} height={240} role="img" aria-label="Invite code to scan">
      <rect x={-2} y={-2} width={n + 4} height={n + 4} fill="white" />
      {cells.map(([x, y]) => (
        <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill="black" />
      ))}
    </svg>
  );
}

type Step = 'who' | 'scan' | 'words' | 'mismatch' | 'done';

/**
 * Review F4: an existing family phone shows a one-time QR invite; both phones
 * then show the same six words, and a person checks them side by side before
 * the new device gets the family key. The new device is written to the
 * signed phone history and every member sees "New device added".
 */
export function AddPhone() {
  const nav = useNav();
  const {addDevice} = useStore();
  const [step, setStep] = useState<Step>('who');
  const [memberId, setMemberId] = useState('mom');
  const [kind, setKind] = useState('iPad');
  const secret = useMemo(() => crypto.getRandomValues(new Uint8Array(16)), []);
  const words = useMemo(() => sixWords(secret), [secret]);
  const name = `${members.find(m => m.id === memberId)?.name}'s ${kind}`;

  return (
    <Screen title="Add a phone">
      {step === 'who' && (
        <VStack gap={4}>
          <Heading level={2}>Who is the new phone for?</Heading>
          <Text color="secondary">Do this with both phones in your hands, in the same room.</Text>
          <Selector label="Person" options={members.filter(m => !m.caretakerId).map(m => ({value: m.id, label: m.name}))} value={memberId} onChange={v => setMemberId(v ?? 'mom')} size="lg" />
          <Selector label="What is it?" options={['Android phone', 'iPhone', 'iPad', 'Laptop']} value={kind} onChange={v => setKind(v ?? 'iPad')} size="lg" />
          <Button label="Show the invite code" variant="primary" size="lg" width="100%" onClick={() => setStep('scan')} />
        </VStack>
      )}
      {step === 'scan' && (
        <VStack gap={4}>
          <Heading level={2}>On {name}, open Potli and scan this</Heading>
          <Center>
            <Card padding={3}>
              <PracticeQr secret={secret} />
            </Card>
          </Center>
          <Text type="supporting" color="secondary">
            This code works once, for 10 minutes. Never send it as a photo or on WhatsApp.
          </Text>
          <Button label="The new phone has scanned it" variant="primary" size="lg" width="100%" onClick={() => setStep('words')} />
        </VStack>
      )}
      {step === 'words' && (
        <VStack gap={4}>
          <Heading level={2}>Do both phones show these six words?</Heading>
          <Text color="secondary">Hold the phones side by side and check every word.</Text>
          <Card variant="muted" padding={4}>
            <Grid columns={2} gap={4}>
              {words.map((w, i) => (
                <HStack key={i} gap={2} vAlign="center">
                  <Text size="lg" color="secondary" hasTabularNumbers>
                    {i + 1}
                  </Text>
                  <Text size="xl" weight="bold">
                    {w}
                  </Text>
                </HStack>
              ))}
            </Grid>
          </Card>
          <Button
            label="Yes, all six match"
            variant="primary"
            size="lg"
            width="100%"
            onClick={() => {
              addDevice({id: `dev-${Date.now()}`, name, memberId, kind: kind as 'iPad', lastUsed: 'Now'});
              setStep('done');
            }}
          />
          <Button label="No, something is different" variant="destructive" size="lg" width="100%" onClick={() => setStep('mismatch')} />
        </VStack>
      )}
      {step === 'mismatch' && (
        <VStack gap={4}>
          <Banner status="error" title="Stopped. Nothing was shared." description="The words did not match, so the phone you scanned may not be the one in your hand. Start again with both phones in the same room." />
          <Button label="Back to family" size="lg" width="100%" onClick={nav.back} />
        </VStack>
      )}
      {step === 'done' && (
        <VStack gap={4} hAlign="center">
          <Icon icon={CheckCircleIcon} size="lg" color="success" />
          <Heading level={2} justify="center">
            {name} is now part of the family
          </Heading>
          <Text justify="center" color="secondary">
            Every member will see: “New device added: {name}”. If nobody in the family did this, anyone can remove it.
          </Text>
          <Button label="Done" variant="primary" size="lg" width="100%" onClick={nav.back} />
        </VStack>
      )}
    </Screen>
  );
}
