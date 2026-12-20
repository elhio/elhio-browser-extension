import { browser } from 'wxt/browser';

import { SettingsRow, SettingsSection } from './SettingsSection';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { t } from '@/lib/i18n';
import { useSetting } from '@/lib/settings';

export function GeneralSettingsCard() {
  const [isActive, setIsActive] = useSetting('isActive');

  const version = `v${browser.runtime.getManifest().version}`;

  const handleUpdateCheck = async () => {
    const installed = browser.runtime.getManifest().version;

    // Safari has no `requestUpdateCheck`; extensions update via their App Store container app. Ask the
    // iTunes Lookup API for the latest published version and hand the user off to the store if newer.
    // The store versions the app, which is released separately from this extension, so compare against
    // the app's version as its native handler reported it, and only fall back to our own.
    // Dynamically imported so the lookup code folds out of the Chrome/Firefox bundles.
    if (import.meta.env.SAFARI) {
      try {
        const [{ fetchAppStoreInfo, isNewerVersion }, { containerAppVersion }] = await Promise.all([
          import('@/lib/update/appStore'),
          import('@/lib/native/reportState')
        ]);
        const [info, appVersion] = await Promise.all([fetchAppStoreInfo(), containerAppVersion.getValue()]);
        if (!info) {
          alert(t('settings_general_update_store_error'));
        } else if (isNewerVersion(info.version, appVersion ?? installed)) {
          alert(`${t('settings_general_update_available')} v${info.version}. ${t('settings_general_update_open_store')}`);
          if (info.url) browser.tabs.create({ url: info.url });
        } else {
          alert(t('settings_general_update_latest'));
        }
      } catch (err) {
        console.warn('App Store update check failed:', err);
        alert(t('settings_general_update_store_error'));
      }
      return;
    }

    try {
      const result = await browser.runtime.requestUpdateCheck();
      if (result.status === 'update_available') {
        alert(`${t('settings_general_update_available')} ${result.version}. ${t('settings_general_update_downloading')}`);
        browser.runtime.reload();
      } else if (result.status === 'no_update') {
        alert(t('settings_general_update_latest'));
      } else {
        alert(t('settings_general_update_throttled'));
      }
    } catch (err) {
      console.warn('Update check failed:', err);
      alert(t('settings_general_update_error'));
    }
  };

  return (
    <SettingsSection title={t('settings_general_title')}>
      <SettingsRow
        label={t('settings_general_status')}
        description={t(isActive ? 'settings_general_active' : 'settings_general_inactive')}
        control={(labelling) => (
          <Switch
            {...labelling}
            checked={isActive}
            onCheckedChange={setIsActive}
            data-testid="settings-status-toggle"
          />
        )}
      />
      <SettingsRow
        label={t('settings_general_version')}
        description={version}
        control={() => (
          <Button variant="outline" size="sm" onClick={handleUpdateCheck}>
            {t('settings_general_update')}
          </Button>
        )}
      />
    </SettingsSection>
  );
}
