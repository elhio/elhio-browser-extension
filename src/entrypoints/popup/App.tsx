import { useEffect } from 'react';
import { browser } from 'wxt/browser';

import { TopBar } from '@/components/app/TopBar';
import { ChoiceField } from '@/components/popup/FieldRow';
import { PopupFooter } from '@/components/popup/PopupFooter';
import { SpaceField } from '@/components/popup/SpaceField';
import { StatusRow } from '@/components/popup/StatusRow';
import { TargetsField } from '@/components/popup/TargetsField';
import { useActiveSite } from '@/components/popup/useActiveSite';
import type { LastAccount } from '@/lib/account/lastAccount';
import { useAccount, useSpaces } from '@/lib/account/useAccount';
import { sessionKey } from '@/lib/auth/session';
import { t } from '@/lib/i18n';
import { APP_SYNC_MESSAGE, type AppSyncRequest } from '@/lib/messaging/appSync';
import { useStored, type Settings } from '@/lib/settings';
import { isSkipped as isSiteSkipped, skipSite, unskipSite } from '@/lib/settings/skippedSites';
import { getSiteStatus } from '@/lib/status/siteStatus';

function App() {
  const { stored, change } = useStored();
  const site = useActiveSite();
  const needsSetup = stored !== null && !stored.settings.hasCompletedSetup;

  // On Safari, take a change made in the container app before showing the settings; the watcher in
  // `useStored` shows it as soon as it lands.
  useEffect(() => {
    if (!import.meta.env.SAFARI) return;
    browser.runtime.sendMessage({ type: APP_SYNC_MESSAGE } satisfies AppSyncRequest).catch(() => {});
  }, []);

  // Without a setup the extension isn't usable yet: hand off to its tab (the same `/setup.html` the
  // background auto-opens). Opening it as the active tab pulls focus away, which dismisses the popup
  // on its own, as with the "Settings" button. We deliberately do NOT call `window.close()`: on macOS
  // Safari the popover is anchored to the originating tab, and closing it programmatically makes
  // Safari restore that tab, flashing the wizard for a split second and snapping back.
  useEffect(() => {
    if (needsSetup) void browser.tabs.create({ url: browser.runtime.getURL('/setup.html') });
  }, [needsSetup]);

  if (!stored || needsSetup || !site) return null;

  return <Popup current={stored.settings} known={stored.account} site={site} onChange={change} />;
}

function Popup({
  current,
  known,
  site,
  onChange,
}: {
  current: Settings;
  known: LastAccount | null;
  site: NonNullable<ReturnType<typeof useActiveSite>>;
  onChange: (change: Partial<Settings>) => void;
}) {
  const { isActive, exceptionSites } = current;
  const { host, stats } = site;

  const session = sessionKey(current);
  const account = useAccount(session, known);
  const { spaces, isUnavailable } = useSpaces(session, account.profile?.id, known);

  const status = getSiteStatus({ isActive, exceptionSites, host, stats, isSilent: site.isSilent });
  const isSkipped = host !== null && isSiteSkipped(host, exceptionSites);

  const handleSkip = (skip: boolean) => {
    if (host === null) return;
    onChange({ exceptionSites: skip ? skipSite(exceptionSites, host) : unskipSite(exceptionSites, host) });
  };

  return (
    <div className="flex flex-col divide-y">
      <header>
        {/* Names the switch below, too */}
        <TopBar account={account} titleId="popup-title" />
      </header>

      <StatusRow
        status={status}
        stats={stats}
        isActive={isActive}
        onToggle={(next) => onChange({ isActive: next })}
      />

      <main className="flex flex-col gap-1 px-4 py-2">
        <TargetsField targets={current.targets} onChange={(targets) => onChange({ targets })} />
        <ChoiceField
          label={t('field_action')}
          value={current.detectionAction}
          options={[
            { id: 'mark', label: t('popover_action_mark') },
            { id: 'blur', label: t('popover_action_blur') },
            { id: 'hide', label: t('popover_action_hide') },
          ]}
          onChange={(detectionAction) => onChange({ detectionAction })}
          testId="popup-handling-summary"
          optionTestId="popup-action"
        />
        <ChoiceField
          label={t('field_detection')}
          value={current.useDetectorLocalModel ? 'full' : 'quick'}
          options={[
            { id: 'full', label: t('popover_check_full') },
            { id: 'quick', label: t('popover_check_quick') },
          ]}
          onChange={(check) => onChange({ useDetectorLocalModel: check === 'full' })}
          testId="popup-check-summary"
          optionTestId="popup-check"
        />
        {account.isAuthenticated && (
          <SpaceField
            spaces={spaces}
            isUnavailable={isUnavailable || account.isUnavailable}
            value={current.verificatorSpace}
            targets={current.targets}
            onChange={(verificatorSpace) => onChange({ verificatorSpace })}
          />
        )}
      </main>

      {/* On iPhones the popup is a full page, and its last block sits at the bottom (popup/style.css) */}
      <PopupFooter
        status={status}
        isSkipped={isSkipped}
        canSkip={host !== null}
        onSkip={handleSkip}
        onReload={site.reload}
      />
    </div>
  );
}

export default App;
