import { browser } from 'wxt/browser';
import { EyeIcon, EyeOffIcon, RotateCwIcon, SettingsIcon } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { t } from '@/lib/i18n';
import type { SiteStatus } from '@/lib/status/siteStatus';

/** The one thing to do about this website, and the way to the settings. */
export function PopupFooter({
  status,
  isSkipped,
  canSkip,
  onSkip,
  onReload,
}: {
  status: SiteStatus;
  isSkipped: boolean;
  /** Whether the tab shows a website at all. */
  canSkip: boolean;
  onSkip: (skip: boolean) => void;
  onReload: () => void;
}) {
  return (
    <footer className="flex flex-col p-1.5">
      {status === 'unreached' ? (
        <Button variant="ghost" className="justify-start gap-2.5" onClick={onReload} data-testid="popup-reload">
          <RotateCwIcon data-icon="inline-start" />
          {t('popover_reload_site')}
        </Button>
      ) : (
        <Button
          variant="ghost"
          className="justify-start gap-2.5"
          disabled={!canSkip}
          onClick={() => onSkip(!isSkipped)}
          data-testid="popup-skip"
        >
          {isSkipped ? <EyeIcon data-icon="inline-start" /> : <EyeOffIcon data-icon="inline-start" />}
          {t(isSkipped ? 'popover_check_site' : 'popover_skip_site')}
        </Button>
      )}
      <Button
        variant="ghost"
        className="justify-start gap-2.5"
        data-testid="popup-open-settings"
        onClick={() => void browser.tabs.create({ url: browser.runtime.getURL('/options.html') })}
      >
        <SettingsIcon data-icon="inline-start" />
        {t('popover_settings')}
      </Button>
    </footer>
  );
}
