import {useLayoutEffect, useRef, useState} from 'react';
import {createAnimator} from '@astryxdesign/core';
import {Card} from '@astryxdesign/core/Card';
import {VStack} from '@astryxdesign/core/VStack';
import {HStack} from '@astryxdesign/core/HStack';
import {Link} from '@astryxdesign/core/Link';
import {CheckboxInput} from '@astryxdesign/core/CheckboxInput';
import {Heading} from '@astryxdesign/core/Heading';
import {Text} from '@astryxdesign/core/Text';
import {Icon} from '@astryxdesign/core/Icon';
import {Divider} from '@astryxdesign/core/Divider';
import {CheckCircleIcon} from '@heroicons/react/24/outline';
import {POLICY, forgetAgreed, hasAgreed, recordAgreed} from '../app/policies';
import {t} from '../i18n';
import {phrase} from '../i18n/phrase';

/** Has someone on this phone agreed to Potli's terms? Re-renders when the box changes. */
export function useAgreed(): [boolean, (v: boolean) => void] {
  const [agreed, setAgreed] = useState(hasAgreed);
  const change = (v: boolean) => {
    if (v) recordAgreed();
    else forgetAgreed();
    setAgreed(v);
  };
  return [agreed, change];
}

/**
 * A tick that lands: the box gives a small press and the check grows into it,
 * on Astryx's animator (its springs follow the theme's motion, and under Reduce
 * Motion it fades instead). The box and check are Astryx's stable class targets.
 */
function useTickMotion(agreed: boolean) {
  const ref = useRef<HTMLElement>(null);
  const first = useRef(true);
  useLayoutEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const box = ref.current?.querySelector<HTMLElement>('.astryx-checkbox-indicator');
    const check = ref.current?.querySelector<HTMLElement>('.astryx-checkbox-indicator-check');
    if (!box) return;
    const boxMotion = createAnimator(box);
    const checkMotion = check && agreed ? createAnimator(check) : null;
    boxMotion.set({scale: agreed ? 0.84 : 0.94});
    checkMotion?.set({scale: 0.3, opacity: 0});
    const frame = requestAnimationFrame(() => {
      void boxMotion.animate({scale: 1});
      void checkMotion?.animate({scale: 1, opacity: 1});
    });
    return () => {
      cancelAnimationFrame(frame);
      boxMotion.destroy();
      checkMotion?.destroy();
    };
  }, [agreed]);
  return ref;
}

/**
 * What Potli does with what people add, said in four plain lines in the person's own
 * language, right where they agree. The law asks for a notice that makes sense on its
 * own (DPDP Rules 2025, rule 3), and older readers rarely open a policy page, so the
 * links below stay for the full wording (Kshitij, 25 Dec).
 */
export const NOTICE = [
  phrase('What you add is locked on this phone before it goes anywhere.'),
  phrase('A locked copy goes to your family’s own Google Drive.'),
  phrase('Nobody outside your family can read it, not even Furrysh.'),
  phrase('You can stop at any time: erase Potli in Settings and remove its Google access.'),
] as const;

/**
 * The short notice and the "I agree" box shown before anyone installs or starts Potli.
 * The links open the pages in a new tab, so the tick and the first page stay as they were.
 */
export function AgreeTerms({agreed, onChange}: {agreed: boolean; onChange: (v: boolean) => void}) {
  const ref = useTickMotion(agreed);
  return (
    <Card padding={4} width="100%">
      <VStack gap={3}>
        <Heading level={2}>{t('Before you start')}</Heading>
        <VStack gap={2} role="list">
          {NOTICE.map(line => (
            <HStack key={line} gap={2} vAlign="start" role="listitem">
              <Icon icon={CheckCircleIcon} color="success" size="md" aria-hidden />
              <Text>{t(line)}</Text>
            </HStack>
          ))}
        </VStack>
        <Divider />
        <VStack ref={ref} gap={2}>
          <CheckboxInput
            label={t('I agree to Potli’s Terms of Use and Privacy Policy')}
            description={agreed ? undefined : t('Tick this box to start using Potli.')}
            value={agreed}
            onChange={v => onChange(v)}
          />
          {/* Under the words, not under the box: 32 px box + 8 px gap (theme) = 40 px, step 10. */}
          <HStack gap={5} wrap="wrap" paddingInlineStart={10}>
            <Link href={POLICY.terms} target="_blank" rel="noopener" isStandalone hasUnderline>
              {t('Terms of Use')}
            </Link>
            <Link href={POLICY.privacy} target="_blank" rel="noopener" isStandalone hasUnderline>
              {t('Privacy Policy')}
            </Link>
          </HStack>
        </VStack>
      </VStack>
    </Card>
  );
}
