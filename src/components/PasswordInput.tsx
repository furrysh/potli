import {useEffect, useState} from 'react';
import {HStack} from '@astryxdesign/core/HStack';
import {StackItem} from '@astryxdesign/core/Stack';
import {TextInput} from '@astryxdesign/core/TextInput';
import {Button} from '@astryxdesign/core/Button';
import {Icon} from '@astryxdesign/core/Icon';
import {EyeIcon, EyeSlashIcon} from '@heroicons/react/24/outline';

export const TYPED_REVEAL_SECONDS = 30;

/**
 * A password or PIN field with a big Show / Hide button beside it, so a parent
 * can check what they typed (Kshitij, 7 Dec). Shown text hides itself again
 * after 30 seconds, like saved secrets do. While shown, the keyboard is told
 * not to learn or correct the words.
 */
export function PasswordInput({
  label,
  value,
  onChange,
  description,
  isOptional,
  onEnter,
  hasAutoFocus,
  isNumeric,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  description?: string;
  isOptional?: boolean;
  onEnter?: () => void;
  hasAutoFocus?: boolean;
  isNumeric?: boolean;
}) {
  const [isShown, setShown] = useState(false);
  useEffect(() => {
    if (!isShown) return;
    const t = setTimeout(() => setShown(false), TYPED_REVEAL_SECONDS * 1000);
    return () => clearTimeout(t);
  }, [isShown]);

  return (
    <HStack gap={2} vAlign="end">
      <StackItem size="fill">
        <TextInput
          type={isShown ? 'text' : 'password'}
          label={label}
          description={description}
          isOptional={isOptional}
          value={value}
          onChange={onChange}
          onEnter={onEnter}
          size="lg"
          hasAutoFocus={hasAutoFocus}
          inputMode={isNumeric ? 'numeric' : undefined}
          autoComplete="off"
          autoCapitalize="none"
          hasAutoCorrect={false}
          hasSpellCheck={false}
        />
      </StackItem>
      <StackItem size="static">
        <Button
          label={isShown ? 'Hide' : 'Show'}
          aria-label={isShown ? `Hide ${label}` : `Show ${label}`}
          aria-pressed={isShown}
          size="lg"
          variant="secondary"
          icon={<Icon icon={isShown ? EyeSlashIcon : EyeIcon} />}
          onClick={() => setShown(s => !s)}
        />
      </StackItem>
    </HStack>
  );
}
