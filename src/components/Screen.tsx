import type {ReactNode} from 'react';
import {Layout, LayoutContent, LayoutHeader} from '@astryxdesign/core/Layout';
import {HStack} from '@astryxdesign/core/HStack';
import {StackItem} from '@astryxdesign/core/Stack';
import {Heading} from '@astryxdesign/core/Heading';
import {Text} from '@astryxdesign/core/Text';
import {Button} from '@astryxdesign/core/Button';
import {Icon} from '@astryxdesign/core/Icon';
import {VStack} from '@astryxdesign/core/VStack';
import {ArrowLeftIcon, LockClosedIcon, MoonIcon, SunIcon} from '@heroicons/react/24/outline';
import {useLook} from '../app/look';
import {useNav} from '../app/nav';
import {useLock} from '../app/lock';
import {RowsSkeleton, useFirstOpen} from './Loading';
import {t} from '../i18n';

export const CONTENT_WIDTH = 640;

/**
 * Every screen (Stitch header): Back top-left (on Home, the Potli icon and name),
 * the light/dark switch and Lock top-right, then the title. One task per screen.
 */
export function Screen({
  title,
  titleStart,
  titleEnd,
  subtitle,
  children,
  loadingKey,
  skeleton,
  isPaper,
}: {
  title: string;
  /** Icon chip before the title, e.g. the kind of entry. */
  titleStart?: ReactNode;
  /** Small count or badge after the title. */
  titleEnd?: ReactNode;
  subtitle?: ReactNode;
  children: ReactNode;
  loadingKey?: string;
  skeleton?: ReactNode;
  /** Only while printing: leaves Back, the look switch and Lock off the paper. */
  isPaper?: boolean;
}) {
  const nav = useNav();
  const isLoading = useFirstOpen(loadingKey ?? title, loadingKey ? 450 : 0);
  const {lock} = useLock();
  const look = useLook();
  const isHome = !nav.canGoBack;
  return (
    <Layout
      height="auto"
      contentWidth={CONTENT_WIDTH}
      header={
        isPaper ? undefined : (
        <LayoutHeader padding={5} role="banner">
          <HStack gap={2} vAlign="center">
            {isHome ? (
              <HStack gap={2} vAlign="center">
                <img src="brand/potli-icon.svg" alt="" width={44} height={44} />
                <Heading level={2}>{title}</Heading>
              </HStack>
            ) : (
              <Button label={t('Back')} size="lg" variant="secondary" icon={<Icon icon={ArrowLeftIcon} />} onClick={nav.back} />
            )}
            <StackItem size="fill">{null}</StackItem>
            {isHome ? (
              <Button
                label={look.isDark ? t('Light') : t('Dark')}
                aria-label={look.isDark ? t('Switch to light look') : t('Switch to dark look')}
                size="lg"
                variant="secondary"
                icon={<Icon icon={look.isDark ? SunIcon : MoonIcon} />}
                onClick={() => look.setMode(look.isDark ? 'light' : 'dark')}
              />
            ) : (
              <Button
                label={look.isDark ? t('Switch to light look') : t('Switch to dark look')}
                isIconOnly
                size="lg"
                variant="secondary"
                icon={<Icon icon={look.isDark ? SunIcon : MoonIcon} />}
                onClick={() => look.setMode(look.isDark ? 'light' : 'dark')}
              />
            )}
            <Button label={t('Lock')} size="lg" variant="primary" icon={<Icon icon={LockClosedIcon} />} onClick={lock} />
          </HStack>
        </LayoutHeader>
        )
      }
      content={
        <LayoutContent role="main" padding={5}>
          <VStack gap={5} paddingBlockEnd={10}>
            {!isHome && (
              <HStack gap={3} vAlign="center">
                {titleStart}
                <StackItem size="fill">
                  <VStack gap={0.5}>
                    <Heading level={1}>{title}</Heading>
                    {subtitle && <Text color="secondary">{subtitle}</Text>}
                  </VStack>
                </StackItem>
                {titleEnd}
              </HStack>
            )}
            {loadingKey && isLoading ? (skeleton ?? <RowsSkeleton />) : children}
          </VStack>
        </LayoutContent>
      }
    />
  );
}
