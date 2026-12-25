import {useEffect, useState} from 'react';
import {Banner} from '@astryxdesign/core/Banner';
import {Button} from '@astryxdesign/core/Button';
import {useStore} from '../app/store';
import {useNav} from '../app/nav';
import {useVault} from '../app/vault';
import {platform} from '../app/install';
import {useLostPhoneList} from './useLostPhoneList';
import {stepsLeft} from '../logic/lostPhone';
import {buildIcs, calendarKey, datesToAdd} from '../logic/calendar';
import type {DueKind} from '../logic/comingUp';
import {noteOf} from '../logic/note';
import {t} from '../i18n';

/** While a lost phone's list has steps left, one line on Home brings the family back to it. */
export function LostPhoneNudge() {
  const {items} = useStore();
  const nav = useNav();
  const [list] = useLostPhoneList();
  const left = list ? stepsLeft(list, items).length : 0;
  if (!list || !left) return null;
  return (
    <Banner
      status="warning"
      title={t('{deviceName} is out of the family.', {deviceName: list.deviceName})}
      description={left === 1 ? t('1 thing left to do') : t('{n} things left to do', {n: left})}
      endContent={<Button label={t('Open')} onClick={() => nav.go({name: 'lostPhone'})} />}
    />
  );
}

const CALENDAR_KEY = 'calendarAdded';

/** What a calendar event says: the kind of date only, never the entry (calendars often sync to Google or Apple). */
const TITLES: Record<DueKind, () => string> = {
  premium: () => t('Potli: a premium is due'),
  expires: () => t('Potli: a card expires'),
  matures: () => t('Potli: a deposit matures'),
  renew: () => t('Potli: time to renew a document'),
};

/** Opens the calendar file: iPhone shows "Add All" for it; other phones save it for the Calendar app to open. */
function openCalendarFile(ics: string) {
  const file = new File([ics], 'potli-dates.ics', {type: 'text/calendar'});
  const url = URL.createObjectURL(file);
  if (platform() === 'iphone') {
    window.location.assign(url);
  } else {
    const a = document.createElement('a');
    a.href = url;
    a.download = file.name;
    a.click();
  }
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/**
 * Renewal reminders (Kshitij, 15 Dec: the app does the work): when entries hold
 * dates the phone's calendar doesn't have yet, one line offers to add them all.
 * The calendar then reminds the family even when Potli is closed.
 */
export function CalendarNudge() {
  const {items} = useStore();
  const {vault} = useVault();
  const [added, setAdded] = useState<string[] | null>(null);
  const [today] = useState(() => new Date());
  useEffect(() => {
    let alive = true;
    void vault
      ?.setting<string[]>(CALENDAR_KEY)
      .then(a => alive && setAdded(a ?? []))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [vault]);
  if (!added) return null;
  const dues = datesToAdd(items, added, today);
  if (!dues.length) return null;
  const remember = () => {
    const next = [...added, ...dues.map(calendarKey)];
    setAdded(next);
    void vault?.saveSetting(CALENDAR_KEY, next).catch(() => undefined);
  };
  const add = () => {
    openCalendarFile(buildIcs(dues, {title: kind => TITLES[kind](), description: t('Open Potli to see which one.')}));
    remember();
  };
  return (
    <Banner
      status="info"
      title={dues.length === 1 ? t('1 date is not in your phone calendar yet') : t('{n} dates are not in your phone calendar yet', {n: dues.length})}
      description={t('Your calendar reminds you before each one, even when Potli is closed.')}
      endContent={<Button label={t('Add to calendar')} onClick={add} />}
      isDismissable
      onDismiss={remember}
    />
  );
}

const NOTE_NUDGE_KEY = 'noteNudgeHidden';

/**
 * Once someone has saved a few things, one line on Home asks for their
 * "If something happens to me" note (logic/note.ts). It goes away when the note is
 * written, or for good when they close it; the note still opens from Family Potli.
 */
export function NoteNudge() {
  const {items, me} = useStore();
  const nav = useNav();
  const {vault} = useVault();
  const [isHidden, setHidden] = useState<boolean | null>(null);
  useEffect(() => {
    let alive = true;
    void vault
      ?.setting<boolean>(NOTE_NUDGE_KEY)
      .then(h => alive && setHidden(!!h))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [vault]);
  const mine = items.filter(i => !i.inBin && i.ownerId === me && i.type !== 'note').length;
  if (isHidden !== false || mine < 3 || noteOf(items, me)) return null;
  const hide = () => {
    setHidden(true);
    void vault?.saveSetting(NOTE_NUDGE_KEY, true).catch(() => undefined);
  };
  return (
    <Banner
      status="info"
      title={t('Leave a short note for your family')}
      description={t('Who to call first and where your papers are, in case something happens to you.')}
      endContent={<Button label={t('Write it')} onClick={() => nav.go({name: 'note', memberId: me})} />}
      isDismissable
      onDismiss={hide}
    />
  );
}
