import {useEffect, useState} from 'react';
import {Skeleton} from '@astryxdesign/core/Skeleton';
import {VStack} from '@astryxdesign/core/VStack';
import {HStack} from '@astryxdesign/core/HStack';
import {Grid} from '@astryxdesign/core/Grid';
import {StackItem} from '@astryxdesign/core/Stack';

/**
 * Screens opened for the first time after unlocking show a skeleton while
 * Potli opens (decrypts) their items. In the mock-up this is a short pause.
 * The set is cleared on every lock, so the next unlock shows it again.
 */
const opened = new Set<string>();
export function forgetOpenedScreens() {
  opened.clear();
}

export function useFirstOpen(key: string, ms = 450): boolean {
  const [isLoading, setLoading] = useState(() => !opened.has(key));
  useEffect(() => {
    if (!isLoading) return;
    const t = setTimeout(() => {
      opened.add(key);
      setLoading(false);
    }, ms);
    return () => clearTimeout(t);
  }, [isLoading, key, ms]);
  return isLoading;
}

export function RowsSkeleton({rows = 5}: {rows?: number}) {
  return (
    <VStack gap={4} aria-busy="true" aria-label="Opening">
      {Array.from({length: rows}, (_, i) => (
        <HStack key={i} gap={3} vAlign="center">
          <Skeleton width={48} height={48} radius={3} index={i} />
          <StackItem size="fill">
            <VStack gap={2}>
              <Skeleton height={22} width="70%" radius={2} index={i} />
              <Skeleton height={16} width="40%" radius={2} index={i} />
            </VStack>
          </StackItem>
        </HStack>
      ))}
    </VStack>
  );
}

export function HomeSkeleton() {
  return (
    <VStack gap={6} aria-busy="true" aria-label="Opening">
      <Skeleton height={60} radius={3} />
      <Grid columns={2} gap={3}>
        {[0, 1, 2, 3].map(i => (
          <Skeleton key={i} height={170} radius={4} index={i} />
        ))}
      </Grid>
      <Skeleton height={100} radius={4} index={4} />
      <Skeleton height={60} radius={3} index={5} />
    </VStack>
  );
}
