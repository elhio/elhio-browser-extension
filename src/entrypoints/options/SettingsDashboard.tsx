import { TopBar } from '@/components/app/TopBar';
import { ChoiceRows } from '@/components/settings/ChoiceRows';
import { SettingsFooter } from '@/components/settings/SettingsFooter';
import { SettingsRow, SettingsSection } from '@/components/settings/SettingsSection';
import { SkippedSitesSection } from '@/components/settings/SkippedSitesSection';
import { SpaceSection } from '@/components/settings/SpaceSection';
import { TargetsSection } from '@/components/settings/TargetsSection';
import { useScrollToSection } from '@/components/settings/useScrollToSection';
import { Switch } from '@/components/ui/switch';
import type { LastAccount } from '@/lib/account/lastAccount';
import { useAccount, useSpaces } from '@/lib/account/useAccount';
import { sessionKey } from '@/lib/auth/session';
import { t } from '@/lib/i18n';
import type { Settings } from '@/lib/settings';

/**
 * The popup's longer version: the same names in the same order, with every choice explained, and the
 * websites Elhio skips. The account is in the bar's menu, as on the website.
 *
 * @property known - The account as it was last known, shown until the API answers
 */
export default function SettingsDashboard({
  settings,
  known,
  onChange,
}: {
  settings: Settings;
  known: LastAccount | null;
  onChange: (change: Partial<Settings>) => void;
}) {
  useScrollToSection();

  const { isActive, targets } = settings;
  const session = sessionKey(settings);
  const account = useAccount(session, known);
  const spaces = useSpaces(session, account.profile?.id, known);

  return (
    <div className="flex min-h-svh flex-col">
      <header className="border-b">
        <TopBar account={account} className="mx-auto w-full max-w-2xl sm:px-6" />
      </header>

      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col px-4 pt-8 pb-14 sm:px-6">
        <div className="flex flex-col gap-1 pb-6">
          <h1 className="type-title">{t('settings_dashboard_title')}</h1>
          <p className="max-w-[60ch] type-body text-muted-foreground">{t('settings_dashboard_description')}</p>
        </div>

        <div className="flex flex-col gap-8">
          <SettingsRow
            label={<span className="font-medium">{t(isActive ? 'status_on' : 'status_off')}</span>}
            description={t(isActive ? 'settings_status_on_desc' : 'settings_status_off_desc')}
            control={(labelling) => (
              <Switch
                {...labelling}
                checked={isActive}
                onCheckedChange={(next) => onChange({ isActive: next })}
                data-testid="settings-status-toggle"
              />
            )}
          />

          <TargetsSection targets={targets} onChange={(next) => onChange({ targets: next })} />

          <SettingsSection title={t('field_action')} description={t('settings_action_desc')}>
            <ChoiceRows
              label={t('field_action')}
              value={settings.detectionAction}
              choices={[
                { id: 'mark', title: t('action_mark_title'), description: t('action_mark_desc') },
                { id: 'blur', title: t('action_blur_title'), description: t('action_blur_desc') },
                { id: 'hide', title: t('action_hide_title'), description: t('action_hide_desc') },
              ]}
              onChange={(detectionAction) => onChange({ detectionAction })}
              testId="settings-action"
            />
          </SettingsSection>

          <SettingsSection title={t('field_detection')} description={t('settings_detection_desc')}>
            <ChoiceRows
              label={t('field_detection')}
              value={settings.useDetectorLocalModel ? 'full' : 'quick'}
              choices={[
                { id: 'full', title: t('check_full_title'), description: t('check_full_desc') },
                { id: 'quick', title: t('check_quick_title'), description: t('check_quick_desc') },
              ]}
              onChange={(check) => onChange({ useDetectorLocalModel: check === 'full' })}
              testId="settings-check"
            />
          </SettingsSection>

          <SpaceSection
            isLoggedIn={account.isAuthenticated}
            spaces={spaces.spaces}
            isUnavailable={spaces.isUnavailable || account.isUnavailable}
            onRetry={() => {
              account.refetch();
              spaces.refetch();
            }}
            value={settings.verificatorSpace}
            targets={targets}
            onChange={(verificatorSpace) => onChange({ verificatorSpace })}
          />

          <SkippedSitesSection
            sites={settings.exceptionSites}
            onChange={(exceptionSites) => onChange({ exceptionSites })}
          />
        </div>
      </main>

      <SettingsFooter />
    </div>
  );
}
