import {VStack} from '@astryxdesign/core/VStack';
import {Card} from '@astryxdesign/core/Card';
import {Heading} from '@astryxdesign/core/Heading';
import {Text} from '@astryxdesign/core/Text';
import {Banner} from '@astryxdesign/core/Banner';
import {Divider} from '@astryxdesign/core/Divider';
import {QrCode} from './QrCode';
import {groupCode, recoveryQrText} from '../crypto/recovery';
import {folderName} from '../google/drive';
import {dateLocale, switchLanguages, t, type Lang} from '../i18n';

/**
 * The Family Recovery Sheet as it is printed (architecture plan): the code in
 * letters and as a QR code, where to keep the paper, and the steps for the person
 * who takes over, in the family's home language and in English.
 */
export function RecoverySheetPaper({code, family, madeAt, home}: {code: string; family: string; madeAt: Date; /** The family's home language (Kshitij, 14 Dec), whatever this phone shows. */ home: Lang | null}) {
  const langs = switchLanguages(home);
  const folder = folderName(family);
  const site = location.host;
  return (
    <Card padding={4}>
      <VStack gap={4}>
        <VStack gap={1}>
          <Heading level={1}>{t('Potli family recovery sheet')}</Heading>
          {family && <Text size="lg">{t('Family: {name}', {name: family})}</Text>}
          <Text size="lg" color="secondary">{t('Made on {date}', {date: madeAt.toLocaleDateString(dateLocale(), {day: 'numeric', month: 'long', year: 'numeric'})})}</Text>
        </VStack>
        <Banner status="warning" title={t('Keep this paper in the bank locker, with the will, or with someone you trust outside the home. Never keep it with the phones.')} />
        <Text size="lg">{t('With this paper and the family’s Potli file from Google Drive, the person who takes over can see the family’s accounts, policies, nominees and scanned papers. It never shows PINs or passwords.')}</Text>
        <VStack gap={2} hAlign="center">
          <Heading level={2}>{t('Recovery code')}</Heading>
          <Text type="code" size="2xl" weight="bold" hasTabularNumbers justify="center">
            {groupCode(code)}
          </Text>
          <QrCode text={recoveryQrText(code)} size={200} label={t('The recovery code as a QR code')} />
        </VStack>
        {langs.map(lang => (
          <VStack key={lang} gap={2}>
            <Divider />
            <Heading level={2}>{t('For the person who takes over', undefined, lang)}</Heading>
            <Text size="lg">{`1. ${t('Get the family’s Potli file. If the family set this up, Google emails you a link to download it. In the download, open the folder “{folder}” and find the file “potli-family”.', {folder}, lang)}`}</Text>
            <Text size="lg">{`2. ${t('On a phone or computer, open {site} and press “Recover a family”.', {site}, lang)}`}</Text>
            <Text size="lg">{`3. ${t('Choose the potli-family file, then scan the QR code on this paper or type the code.', undefined, lang)}`}</Text>
            <Text size="lg">{`4. ${t('Potli shows each person’s accounts, policies, nominees and papers. Print the list. Banks, depositories and insurers pay out to nominees and legal heirs: ask each one what papers they need.', undefined, lang)}`}</Text>
          </VStack>
        ))}
      </VStack>
    </Card>
  );
}
