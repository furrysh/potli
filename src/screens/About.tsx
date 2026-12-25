import {VStack} from '@astryxdesign/core/VStack';
import {Heading} from '@astryxdesign/core/Heading';
import {Text} from '@astryxdesign/core/Text';
import {Center} from '@astryxdesign/core/Center';
import {Card} from '@astryxdesign/core/Card';
import {Link} from '@astryxdesign/core/Link';
import {HStack} from '@astryxdesign/core/HStack';
import {Screen} from '../components/Screen';
import {APP_VERSION} from '../app/version';
import {useLook} from '../app/look';
import {POLICY} from '../app/policies';
import {t} from '../i18n';

/** Google's page where a person takes back an app's access to their Google account. */
const GOOGLE_APP_ACCESS = 'https://myaccount.google.com/linkedapps';

export function About() {
  // Logos are drawn in black ink: on a dark screen use the versions made for dark backgrounds.
  const {isDark} = useLook();
  return (
    <Screen title={t('About Potli')}>
      <Center>
        <img src={isDark ? 'brand/potli-logo-english-on-dark.svg' : 'brand/potli-logo-english.svg'} alt={t('Potli, family locker by Furrysh')} width={260} />
      </Center>
      <VStack gap={2}>
        <Heading level={2}>{t('The family locker by Furrysh')}</Heading>
        <Text>{t('Potli keeps your family’s PINs, passwords and the list of what you own in one place. It is locked on your own phones before a copy goes to your family’s Google Drive, so nobody outside the family can read it, including Furrysh.')}</Text>
      </VStack>
      <Card padding={4}>
        <VStack gap={2}>
          <Heading level={3}>{t('Need help setting up?')}</Heading>
          <Text>{t('Furrysh can sit with your parents on a video call and set everything up with them. Paid help, booked once.')}</Text>
        </VStack>
      </Card>
      <Card padding={4}>
        <VStack gap={2}>
          <Heading level={3}>{t('Removing Potli')}</Heading>
          <Text>{t('To remove Potli from a phone, open Settings in Potli, then Advanced settings, and use “Erase Potli from this phone”. Then touch and hold the Potli icon on your Home Screen and remove it.')}</Text>
          <Text>{t('To take back Potli’s access to your Google Drive, open the page below, choose Potli, then Remove access. The family’s backup stays in your Google Drive until you delete it there.')}</Text>
          <Link href={GOOGLE_APP_ACCESS} isStandalone hasUnderline>myaccount.google.com/linkedapps</Link>
        </VStack>
      </Card>
      <Card padding={4}>
      <VStack gap={3} hAlign="center">
        <Text color="secondary" justify="center">{t('Made by')}</Text>
        <img src={isDark ? 'brand/furrysh-logo-on-dark.png' : 'brand/furrysh-logo.png'} alt={t('Furrysh')} width={200} />
        <Text color="secondary" justify="center">{t('Version {APP_VERSION}, test version. Free to use. Its code is public so anyone can check it.', {APP_VERSION})}</Text>
        <HStack gap={4} hAlign="center" wrap="wrap">
          <Link href={POLICY.privacy} isStandalone hasUnderline>{t('Privacy Policy')}</Link>
          <Link href={POLICY.terms} isStandalone hasUnderline>{t('Terms of Use')}</Link>
          <Link href={POLICY.retention} isStandalone hasUnderline>{t('Data Retention Policy')}</Link>
        </HStack>
      </VStack>
      </Card>
    </Screen>
  );
}
