import {Card} from '@astryxdesign/core/Card';
import {Center} from '@astryxdesign/core/Center';
import {Icon} from '@astryxdesign/core/Icon';
import type {ComponentType, SVGProps} from 'react';

/** Kept apart from itemMeta.tsx, so the first page can show a tile without the names of every entry kind. */
export type Tone = 'pink' | 'blue' | 'green' | 'orange' | 'purple';

/** A soft tinted tile with the kind's icon in its colour. */
export function KindChip({icon, tone, size = 48}: {icon: ComponentType<SVGProps<SVGSVGElement>>; tone: Tone; size?: 48 | 56}) {
  return (
    <Card variant={tone} padding={0} width={size} height={size}>
      <Center height="100%">
        <Icon icon={icon} size="lg" color={tone} />
      </Center>
    </Card>
  );
}
