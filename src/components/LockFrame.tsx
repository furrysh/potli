import type {ReactNode} from 'react';
import {Layout} from '@astryxdesign/core/Layout';
import {Card} from '@astryxdesign/core/Card';
import {Center} from '@astryxdesign/core/Center';
import {VStack} from '@astryxdesign/core/VStack';

/** The calm full-screen frame used before Potli is open: lock, setup, erased. */
export function LockFrame({children, gap = 6}: {children: ReactNode; gap?: 3 | 4 | 5 | 6}) {
  return (
    <Layout height="auto" padding={3}>
      <Card variant="purple" padding={6} minHeight="calc(100dvh - 24px)">
        <Center minHeight="calc(100dvh - 72px)" role="main">
          <VStack gap={gap} hAlign="center" maxWidth={440} width="100%">
            {children}
          </VStack>
        </Center>
      </Card>
    </Layout>
  );
}
