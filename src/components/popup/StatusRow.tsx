import { Switch } from '@/components/ui/switch';
import { formatNumber, t } from '@/lib/i18n';
import type { TabStats } from '@/lib/messaging/tabStatsMessages';
import type { SiteStatus } from '@/lib/status/siteStatus';

/** What that means for the website in the active tab. */
function describeSite(status: SiteStatus, stats: TabStats | null): string {
  const checked = stats?.checked ?? 0;
  const counts = [formatNumber(checked), formatNumber(stats?.flagged ?? 0)];

  switch (status) {
    case 'off':
      return t('popover_status_off_detail');
    case 'unsupported':
      return t('popover_status_unsupported');
    case 'skipped':
      return t('popover_status_skipped');
    case 'unreached':
      return t('popover_status_unreached');
    case 'waiting':
      return t('popover_status_waiting');
    case 'clear':
      return t(checked === 1 ? 'popover_status_clear_one' : 'popover_status_clear', counts);
    case 'flagged':
      return t(checked === 1 ? 'popover_status_flagged_one' : 'popover_status_flagged', counts);
  }
}

/**
 * The switch for all websites, beside two lines that never change their height: the first is about the
 * extension, on or off, and only the second about the website.
 */
export function StatusRow({
  status,
  stats,
  isActive,
  onToggle,
}: {
  status: SiteStatus;
  stats: TabStats | null;
  isActive: boolean;
  onToggle: (isActive: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4 p-4">
      <div id="popup-status" className="flex min-w-0 flex-col gap-0.5">
        <p className="truncate text-sm font-medium" data-testid="popup-status" data-status={status}>
          {t(isActive ? 'status_on' : 'status_off')}
        </p>
        <p className="truncate type-caption text-muted-foreground tabular-nums" data-testid="popup-status-detail">
          {describeSite(status, stats)}
        </p>
      </div>
      <Switch
        checked={isActive}
        onCheckedChange={onToggle}
        aria-labelledby="popup-title"
        aria-describedby="popup-status"
        data-testid="popup-status-toggle"
      />
    </div>
  );
}
