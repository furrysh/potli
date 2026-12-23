import {useEffect, useState} from 'react';
import {HStack} from '@astryxdesign/core/HStack';
import {StackItem} from '@astryxdesign/core/Stack';
import {TextInput} from '@astryxdesign/core/TextInput';
import {Button} from '@astryxdesign/core/Button';
import {Icon} from '@astryxdesign/core/Icon';
import {EyeIcon, EyeSlashIcon} from '@heroicons/react/24/outline';
import {t} from '../i18n';
import {hiddenTextStyle} from '../themes/potli/potliTheme';

export const TYPED_REVEAL_SECONDS = 30;

/**
 * Whether this browser can draw an ordinary text box as dots. Chrome and Safari (so every
 * iPhone browser) can. Only where it can't does Potli fall back to a browser password box.
 */
export function canDrawDots(): boolean {
  return typeof CSS !== 'undefined' && typeof CSS.supports === 'function' && CSS.supports('-webkit-text-security', 'disc');
}

/**
 * A password or PIN field with a big Show / Hide button beside it, so a parent
 * can check what they typed (Kshitij, 7 Dec). Shown text hides itself again
 * after 30 seconds, like saved secrets do. While shown, the keyboard is told
 * not to learn or correct the words.
 *
 * `isAlwaysShown`: the words show as they are typed, with no button. For choosing
 * the Potli password when setting up or joining: that happens at home with family
 * helping, and seeing the words avoids typing mistakes (Kshitij, 10 Dec).
 *
 * Hidden text is an ordinary text box drawn as dots, never a browser password box
 * (Google Safe Browsing flag, 20 Dec). Families type their bank, UPI and Gmail passwords
 * into Potli, and Chrome reports a site where people type passwords it knows from other
 * sites as possible phishing. A text box also keeps Chrome's password manager from offering
 * to save each PIN under potli-furrysh.firebaseapp.com.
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
  isAlwaysShown,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  description?: string;
  isOptional?: boolean;
  onEnter?: () => void;
  hasAutoFocus?: boolean;
  isNumeric?: boolean;
  isAlwaysShown?: boolean;
}) {
  const [isShown, setShown] = useState(false);
  useEffect(() => {
    if (!isShown) return;
    const t = setTimeout(() => setShown(false), TYPED_REVEAL_SECONDS * 1000);
    return () => clearTimeout(t);
  }, [isShown]);

  const isHidden = !isShown && !isAlwaysShown;
  const dots = isHidden && canDrawDots();
  const field = (
    <TextInput
      type={isHidden && !dots ? 'password' : 'text'}
      controlStyle={dots ? hiddenTextStyle : undefined}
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
  );
  if (isAlwaysShown) return field;
  return (
    <HStack gap={2} vAlign="end">
      <StackItem size="fill">{field}</StackItem>
      <StackItem size="static">
        <Button
          label={isShown ? t('Hide') : t('Show')}
          aria-label={isShown ? t('Hide {label}', {label}) : t('Show {label}', {label})}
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
