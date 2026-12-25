import {Button} from '@astryxdesign/core/Button';
import {Icon} from '@astryxdesign/core/Icon';
import {MoonIcon, SunIcon} from '@heroicons/react/24/outline';
import {useLook} from '../app/look';
import {t} from '../i18n';

/**
 * The light/dark switch with its word, as on Home. Also on the first page and the
 * lock screen, so the look can be changed before Potli is open (Kshitij, 25 Dec).
 */
export function LookSwitch() {
  const look = useLook();
  return (
    <Button
      label={look.isDark ? t('Light') : t('Dark')}
      aria-label={look.isDark ? t('Switch to light look') : t('Switch to dark look')}
      size="lg"
      variant="secondary"
      icon={<Icon icon={look.isDark ? SunIcon : MoonIcon} />}
      onClick={() => look.setMode(look.isDark ? 'light' : 'dark')}
    />
  );
}
