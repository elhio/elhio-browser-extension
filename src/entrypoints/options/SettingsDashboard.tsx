import { t } from '@/lib/i18n';
import { GeneralSettingsCard } from '@/components/settings/GeneralSettingsCard';
import { TargetsSettingsCard } from '@/components/settings/TargetsSettingsCard';
import { ActionSettingsCard } from '@/components/settings/ActionSettingsCard';
import { DetectionSettingsCard } from '@/components/settings/DetectionSettingsCard';
import { VerificationSettingsCard } from '@/components/settings/VerificationSettingsCard';
import { AccountSettingsCard } from '@/components/settings/AccountSettingsCard';
import { ExceptionSiteListCard } from '@/components/settings/ExceptionSiteListCard';
import { useScrollToCard } from '@/components/settings/useScrollToCard';
import { SettingsFooter } from '@/components/settings/SettingsFooter';

export default function SettingsDashboard() {
  useScrollToCard();

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-10 px-6 py-10">
      <header className="flex items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="type-title">{t('settings_dashboard_title')}</h1>
          <p className="type-body text-muted-foreground">{t('settings_dashboard_description')}</p>
        </div>
        <img src="/icons/128.png" alt="" className="size-12 shrink-0" />
      </header>

      <main className="flex flex-col gap-8">
        <GeneralSettingsCard />
        <TargetsSettingsCard />
        <ActionSettingsCard />
        <DetectionSettingsCard />
        <VerificationSettingsCard />
        <AccountSettingsCard />
        <ExceptionSiteListCard />
      </main>

      <SettingsFooter />
    </div>
  );
}
