import {useId, useState, type ReactNode} from 'react';
import {HStack} from '@astryxdesign/core/HStack';
import {VStack} from '@astryxdesign/core/VStack';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {ChevronDownIcon, ChevronUpIcon} from '@heroicons/react/24/outline';
import {RiseIn} from './Motion';

/**
 * A section that opens and closes, with a big raised round arrow button at the end
 * of its heading (Kshitij, 10 Dec: Astryx's small chevron was hard to press). The
 * heading itself opens it too. Use instead of Collapsible everywhere.
 */
export function Fold({trigger, label, isOpen: controlled, onOpenChange, children}: {trigger: ReactNode; label: string; isOpen?: boolean; onOpenChange?(open: boolean): void; children: ReactNode}) {
  const [own, setOwn] = useState(false);
  const isOpen = controlled ?? own;
  const id = useId();
  const toggle = () => {
    if (controlled === undefined) setOwn(!isOpen);
    onOpenChange?.(!isOpen);
  };
  return (
    <VStack gap={3}>
      <HStack gap={3} vAlign="center" onClick={toggle}>
        <VStack gap={0} width="100%">
          {trigger}
        </VStack>
        <IconButton
          label={`${isOpen ? 'Hide' : 'Show'} ${label}`}
          aria-expanded={isOpen}
          aria-controls={id}
          variant="secondary"
          size="lg"
          elevation="med"
          icon={<Icon icon={isOpen ? ChevronUpIcon : ChevronDownIcon} size="lg" />}
          onClick={e => {
            e.stopPropagation();
            toggle();
          }}
        />
      </HStack>
      <VStack gap={3} id={id} hidden={!isOpen}>
        {isOpen && <RiseIn>{children}</RiseIn>}
      </VStack>
    </VStack>
  );
}
