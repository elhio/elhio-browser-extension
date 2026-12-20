import { SettingsRow, SettingsSection } from './SettingsSection';
import { Switch } from '@/components/ui/switch';
import { t, type MessageKey } from '@/lib/i18n';
import { useSetting } from '@/lib/settings';
import type { DetectionCategory } from '@/lib/detection';

const ROWS: { id: DetectionCategory; label: MessageKey; description: MessageKey }[] = [
  { id: 'aiGenerated', label: 'settings_targets_ai_label', description: 'settings_targets_ai_desc' },
  { id: 'violent', label: 'settings_targets_violent_label', description: 'settings_targets_violent_desc' },
  { id: 'explicit', label: 'settings_targets_explicit_label', description: 'settings_targets_explicit_desc' },
];

export function TargetsSettingsCard() {
  const [targets, setTargets] = useSetting('targets');
  const activeCount = Object.values(targets).filter(Boolean).length;

  return (
    <SettingsSection title={t('settings_targets_title')}>
      {ROWS.map(({ id, label, description }) => (
        <SettingsRow
          key={id}
          label={t(label)}
          description={t(description)}
          control={(labelling) => (
            <Switch
              {...labelling}
              checked={targets[id]}
              // Something has to be left to look for
              disabled={targets[id] && activeCount === 1}
              onCheckedChange={(checked) => setTargets({ ...targets, [id]: checked })}
            />
          )}
        />
      ))}
    </SettingsSection>
  );
}
