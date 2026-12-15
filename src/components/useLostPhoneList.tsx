import {useCallback, useEffect, useState} from 'react';
import {useVault} from '../app/vault';
import {LOST_PHONE_KEY, type LostPhoneList} from '../logic/lostPhone';

/** The saved list for the last lost phone, and a way to change it (kept on this phone only, never uploaded). */
export function useLostPhoneList(): [LostPhoneList | null, (l: LostPhoneList | null) => Promise<void>] {
  const {vault} = useVault();
  const [list, setList] = useState<LostPhoneList | null>(null);
  useEffect(() => {
    let alive = true;
    void vault
      ?.setting<LostPhoneList | null>(LOST_PHONE_KEY)
      .then(l => alive && setList(l ?? null))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [vault]);
  const save = useCallback(
    async (l: LostPhoneList | null) => {
      setList(l);
      await vault?.saveSetting(LOST_PHONE_KEY, l).catch(() => undefined);
    },
    [vault],
  );
  return [list, save];
}
