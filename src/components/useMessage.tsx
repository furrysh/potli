import {useCallback} from 'react';
import {useToast as useAstryxToast} from '@astryxdesign/core/Toast';
import type {ShowToastFn, ToastContentRenderProps} from '@astryxdesign/core/Toast';
import {HStack} from '@astryxdesign/core/HStack';
import {StackItem} from '@astryxdesign/core/Stack';
import {Text} from '@astryxdesign/core/Text';
import {Icon} from '@astryxdesign/core/Icon';
import {Button} from '@astryxdesign/core/Button';
import {CheckCircleIcon, ExclamationCircleIcon, XMarkIcon} from '@heroicons/react/24/outline';
import {t} from '../i18n';

/**
 * Potli's short messages (Stitch "Toast": icon + message + optional Undo pill).
 * One layout for every message: the icon, the words and the buttons share one
 * centre line, the words wrap beside them, and Undo and the close cross sit
 * together at the end (Kshitij, 14 Dec: the Undo button sat higher than the words).
 * Use it in place of Astryx's useToast; it takes the same options.
 */
function messageLayout({body, endContent, type, dismiss}: ToastContentRenderProps) {
  return (
    <HStack gap={3} vAlign="center">
      <Icon icon={type === 'error' ? ExclamationCircleIcon : CheckCircleIcon} size="lg" />
      <StackItem size="fill">
        <Text>{body}</Text>
      </StackItem>
      {endContent && <StackItem>{endContent}</StackItem>}
      <Button label={t('Close')} isIconOnly variant="ghost" size="lg" icon={<Icon icon={XMarkIcon} />} onClick={dismiss} />
    </HStack>
  );
}

export function useToast(): ShowToastFn {
  const show = useAstryxToast();
  return useCallback<ShowToastFn>(options => show({renderContent: messageLayout, ...options}), [show]);
}
