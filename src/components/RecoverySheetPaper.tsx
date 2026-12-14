import {VStack} from '@astryxdesign/core/VStack';
import {Card} from '@astryxdesign/core/Card';
import {Heading} from '@astryxdesign/core/Heading';
import {Text} from '@astryxdesign/core/Text';
import {Banner} from '@astryxdesign/core/Banner';
import {Divider} from '@astryxdesign/core/Divider';
import {HStack} from '@astryxdesign/core/HStack';
import {Grid} from '@astryxdesign/core/Grid';
import {StackItem} from '@astryxdesign/core/Stack';
import {QrCode} from './QrCode';
import {PaperOnePage} from './PaperPages';
import {groupCode, recoveryQrText} from '../crypto/recovery';
import {folderName} from '../google/drive';
import {dateLocale, switchLanguages, t, type Lang} from '../i18n';

/** The four steps for the person who takes over, numbered, in one language. */
function steps(lang: Lang, folder: string, site: string): string[] {
  return [
    t('Get the family’s Potli file. If the family set this up, Google emails you a link to download it. In the download, open the folder “{folder}” and find the file “potli-family”.', {folder}, lang),
    t('On a phone or computer, open {site} and press “Recover a family”.', {site}, lang),
    t('Choose the potli-family file, then scan the QR code on this paper or type the code.', undefined, lang),
    t('Potli shows each person’s accounts, policies, nominees and papers. Print the list. Banks, depositories and insurers pay out to nominees and legal heirs: ask each one what papers they need.', undefined, lang),
  ].map((step, n) => `${n + 1}. ${step}`);
}

function madeOn(madeAt: Date): string {
  return t('Made on {date}', {date: madeAt.toLocaleDateString(dateLocale(), {day: 'numeric', month: 'long', year: 'numeric'})});
}

/**
 * The Family Recovery Sheet on screen, before it is printed (architecture plan): the code in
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
          <Text size="lg" color="secondary">{madeOn(madeAt)}</Text>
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
            {steps(lang, folder, site).map(step => (
              <Text key={step} size="lg">{step}</Text>
            ))}
          </VStack>
        ))}
      </VStack>
    </Card>
  );
}

/**
 * The Family Recovery Sheet as printed: always one A4 sheet (Kshitij, 14 Dec). The
 * code and QR code sit beside the warning, and the steps stand side by side in the
 * family's home language and in English, each step level with its translation.
 */
export function RecoverySheetPage({code, family, madeAt, home}: {code: string; family: string; madeAt: Date; home: Lang | null}) {
  const langs = switchLanguages(home);
  const folder = folderName(family);
  const site = location.host;
  const columns = langs.map(lang => steps(lang, folder, site));
  return (
    <PaperOnePage>
      <HStack gap={5} vAlign="start">
        <StackItem size="fill">
          <VStack gap={3}>
            <VStack gap={1}>
              <Heading level={1}>{t('Potli family recovery sheet')}</Heading>
              {family && <Text size="lg">{t('Family: {name}', {name: family})}</Text>}
              <Text color="secondary">{madeOn(madeAt)}</Text>
            </VStack>
            <Banner status="warning" title={t('Keep this paper in the bank locker, with the will, or with someone you trust outside the home. Never keep it with the phones.')} />
          </VStack>
        </StackItem>
        <QrCode text={recoveryQrText(code)} size={170} label={t('The recovery code as a QR code')} />
      </HStack>
      <Text>{t('With this paper and the family’s Potli file from Google Drive, the person who takes over can see the family’s accounts, policies, nominees and scanned papers. It never shows PINs or passwords.')}</Text>
      <VStack gap={1}>
        <Heading level={2}>{t('Recovery code')}</Heading>
        <Text type="code" size="2xl" weight="bold" hasTabularNumbers>
          {groupCode(code)}
        </Text>
      </VStack>
      <Divider />
      <Grid columns={langs.length} columnGap={5} rowGap={2}>
        {langs.map(lang => (
          <Heading key={lang} level={2}>
            {t('For the person who takes over', undefined, lang)}
          </Heading>
        ))}
        {columns[0].flatMap((_, n) => columns.map((col, c) => <Text key={`${n}-${c}`}>{col[n]}</Text>))}
      </Grid>
    </PaperOnePage>
  );
}
