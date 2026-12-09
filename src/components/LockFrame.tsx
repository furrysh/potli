import type {ReactNode} from 'react';
import {Layout, LayoutContent} from '@astryxdesign/core/Layout';
import {Center} from '@astryxdesign/core/Center';
import {VStack} from '@astryxdesign/core/VStack';
import {useLook} from '../app/look';

/**
 * The calm full-screen frame used before Potli is open: splash, lock, erased.
 * Plain page, content centred (Stitch design, 9 Dec).
 */
export function LockFrame({children, gap = 6}: {children: ReactNode; gap?: 3 | 4 | 5 | 6}) {
  return (
    <Layout
      height="auto"
      content={
        <LayoutContent padding={5} role="main">
          <Center minHeight="calc(100dvh - 48px)">
            <VStack gap={gap} hAlign="center" maxWidth={440} width="100%">
              {children}
            </VStack>
          </Center>
        </LayoutContent>
      }
    />
  );
}

/** The Potli mark, drawn for the current look (the dark version has a soft glow). */
export function BrandMark({size = 120, alt = ''}: {size?: number; alt?: string}) {
  const {isDark} = useLook();
  return <img src={isDark ? 'brand/potli-mark-dark.svg' : 'brand/potli-mark.svg'} alt={alt} width={size} height={size} />;
}
