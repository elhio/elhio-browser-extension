import { useEffect } from 'react';
import { browser } from 'wxt/browser';

import { OpenInApp } from '@/components/app/OpenInApp';
import { buyTokensInApp, BUY_TOKENS_HASH } from '@/lib/account/buyTokensInApp';
import { APP_SETTINGS_URL } from '@/lib/native/nativeApplication';
import { useStored } from '@/lib/settings';
import SettingsDashboard from './SettingsDashboard';

/** On Safari, the settings live in the Elhio app, and so does its token store. */
function openApp() {
  if (location.hash === BUY_TOKENS_HASH) void buyTokensInApp();
  else window.location.href = APP_SETTINGS_URL;
}

export default function OptionsApp() {
  const { stored, change } = useStored();
  const needsSetup = stored !== null && !stored.settings.hasCompletedSetup;

  // Without a setup there are no settings yet: its own page takes over, as from the popup.
  useEffect(() => {
    if (needsSetup) window.location.replace(browser.runtime.getURL('/setup.html'));
  }, [needsSetup]);

  if (!stored || needsSetup) return null;

  const dashboard = <SettingsDashboard settings={stored.settings} known={stored.account} onChange={change} />;

  if (import.meta.env.SAFARI) {
    return (
      <OpenInApp open={openApp} page={location.hash === BUY_TOKENS_HASH ? 'tokens' : 'settings'}>
        {dashboard}
      </OpenInApp>
    );
  }
  return dashboard;
}
