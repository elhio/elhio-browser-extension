import { useCallback, useEffect, useState } from 'react';

import { lastAccount, type LastAccount } from '@/lib/account/lastAccount';
import { settings, type Settings } from './store';

/**
 * What the device knows already: the settings, kept up to date, and the last known account.
 *
 * A page that waits for it can be drawn in one piece. Starting with stand-in values instead would show
 * them for a moment, and the switches would slide to their real positions.
 *
 * @returns `stored`, `null` until both are read, and `change` to save some of the settings
 */
export function useStored() {
  const [stored, setStored] = useState<{ settings: Settings; account: LastAccount | null } | null>(null);

  useEffect(() => {
    let isMounted = true;

    void Promise.all([settings.getValue(), lastAccount.getValue()]).then(([current, account]) => {
      if (isMounted) setStored({ settings: current, account });
    });

    const unwatch = settings.watch((next) => {
      if (next && isMounted) setStored((before) => before && { ...before, settings: next });
    });

    return () => {
      isMounted = false;
      unwatch();
    };
  }, []);

  const change = useCallback((some: Partial<Settings>) => {
    setStored((before) => before && { ...before, settings: { ...before.settings, ...some } });
    void settings.getValue().then((latest) => settings.setValue({ ...latest, ...some }));
  }, []);

  return { stored, change };
}
