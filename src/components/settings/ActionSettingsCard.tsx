import { SettingsRow, SettingsSection } from './SettingsSection';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { t, type MessageKey } from '@/lib/i18n';
import { useSetting, type DetectionAction } from '@/lib/settings';

const ROWS: { id: DetectionAction; label: MessageKey; description: MessageKey }[] = [
  { id: 'mark', label: 'settings_action_mark_label', description: 'settings_action_mark_desc' },
  { id: 'blur', label: 'settings_action_blur_label', description: 'settings_action_blur_desc' },
  { id: 'hide', label: 'settings_action_hide_label', description: 'settings_action_hide_desc' },
];

export function ActionSettingsCard() {
  const [detectionAction, setDetectionAction] = useSetting('detectionAction');

  return (
    <SettingsSection title={t('settings_action_title')}>
      <RadioGroup
        aria-label={t('settings_action_title')}
        value={detectionAction}
        onValueChange={(value) => setDetectionAction(value as DetectionAction)}
        className="gap-0"
      >
        {ROWS.map(({ id, label, description }) => (
          <SettingsRow
            key={id}
            label={t(label)}
            description={t(description)}
            control={(labelling) => (
              <RadioGroupItem {...labelling} value={id} data-testid={`settings-action-${id}`} />
            )}
          />
        ))}
      </RadioGroup>
    </SettingsSection>
  );
}
