import { SettingsRow, SettingsSection } from './SettingsSection';
import { Switch } from '@/components/ui/switch';
import { t } from '@/lib/i18n';
import { useSetting } from '@/lib/settings';

export function DetectionSettingsCard() {
  const [useDetectorLocalModel, setUseDetectorLocalModel] = useSetting('useDetectorLocalModel');

  return (
    <SettingsSection title={t('settings_detection_title')}>
      <SettingsRow
        label={t('settings_detection_metadata_label')}
        description={t('settings_detection_metadata_desc')}
        control={(labelling) => <Switch {...labelling} checked disabled />}
      />
      <SettingsRow
        label={t('settings_detection_lens_label')}
        description={t('settings_detection_lens_desc')}
        control={(labelling) => (
          <Switch {...labelling} checked={useDetectorLocalModel} onCheckedChange={setUseDetectorLocalModel} />
        )}
      />
    </SettingsSection>
  );
}
