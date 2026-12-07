import type {ReactNode} from 'react';
import {Layout, LayoutContent, LayoutHeader} from '@astryxdesign/core/Layout';
import {HStack} from '@astryxdesign/core/HStack';
import {StackItem} from '@astryxdesign/core/Stack';
import {Heading} from '@astryxdesign/core/Heading';
import {Button} from '@astryxdesign/core/Button';
import {Icon} from '@astryxdesign/core/Icon';
import {Badge} from '@astryxdesign/core/Badge';
import {VStack} from '@astryxdesign/core/VStack';
import {ArrowLeftIcon, LockClosedIcon, MoonIcon, SunIcon} from '@heroicons/react/24/outline';
import {useLook} from '../app/look';
import {useNav} from '../app/nav';
import {useLock} from '../app/lock';
import {RowsSkeleton, useFirstOpen} from './Loading';

export const CONTENT_WIDTH = 640;

/**
 * Every screen: a big Back button in the same place (top left), the title,
 * and Lock always in the top right. One task per screen.
 */
export function Screen({title, children, loadingKey, skeleton}: {title: string; children: ReactNode; loadingKey?: string; skeleton?: ReactNode}) {
  const nav = useNav();
  const isLoading = useFirstOpen(loadingKey ?? title, loadingKey ? 450 : 0);
  const {lock} = useLock();
  const look = useLook();
  return (
    <Layout
      height="auto"
      contentWidth={CONTENT_WIDTH}
      header={
        <LayoutHeader padding={3} role="banner">
          <VStack gap={2}>
            <HStack gap={2} vAlign="center">
              {nav.canGoBack ? (
                <Button label="Back" size="lg" variant="secondary" icon={<Icon icon={ArrowLeftIcon} />} onClick={nav.back} />
              ) : (
                <img src="brand/potli-icon.svg" alt="" width={52} height={52} />
              )}
              <StackItem size="fill">{null}</StackItem>
              <Button
                label={look.isDark ? 'Switch to light look' : 'Switch to dark look'}
                isIconOnly
                size="lg"
                variant="secondary"
                icon={<Icon icon={look.isDark ? SunIcon : MoonIcon} />}
                onClick={() => look.setMode(look.isDark ? 'light' : 'dark')}
              />
              <Button label="Lock" size="lg" variant="secondary" icon={<Icon icon={LockClosedIcon} />} onClick={lock} />
            </HStack>
            <HStack gap={2} vAlign="center" wrap="wrap">
              <Heading level={1}>{title}</Heading>
              <Badge variant="yellow" label="Test version" />
            </HStack>
          </VStack>
        </LayoutHeader>
      }
      content={
        <LayoutContent role="main" padding={4}>
          <VStack gap={6} paddingBlockEnd={10}>
            {loadingKey && isLoading ? (skeleton ?? <RowsSkeleton />) : children}
          </VStack>
        </LayoutContent>
      }
    />
  );
}
