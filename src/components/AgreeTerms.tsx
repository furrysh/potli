import {useState} from 'react';
import {Card} from '@astryxdesign/core/Card';
import {VStack} from '@astryxdesign/core/VStack';
import {HStack} from '@astryxdesign/core/HStack';
import {Link} from '@astryxdesign/core/Link';
import {CheckboxInput} from '@astryxdesign/core/CheckboxInput';
import {POLICY, forgetAgreed, hasAgreed, recordAgreed} from '../app/policies';
import {t} from '../i18n';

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
 * The "I agree" box shown before anyone installs or starts Potli. The links open
 * the pages in a new tab, so the tick and the first page stay as they were.
 */
export function AgreeTerms({agreed, onChange}: {agreed: boolean; onChange: (v: boolean) => void}) {
  return (
    <Card padding={4} width="100%">
      <VStack gap={3}>
        <CheckboxInput
          label={t('I agree to Potli’s Terms of Use and Privacy Policy')}
          description={agreed ? undefined : t('Tick this box to start using Potli.')}
          value={agreed}
          onChange={v => onChange(v)}
          isRequired
        />
        <HStack gap={4} wrap="wrap">
          <Link href={POLICY.terms} target="_blank" rel="noopener" isStandalone hasUnderline>
            {t('Terms of Use')}
          </Link>
          <Link href={POLICY.privacy} target="_blank" rel="noopener" isStandalone hasUnderline>
            {t('Privacy Policy')}
          </Link>
        </HStack>
      </VStack>
    </Card>
  );
}
