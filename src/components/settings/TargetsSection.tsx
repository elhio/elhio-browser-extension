import { Switch } from '@/components/ui/switch';
import type { DetectionCategory, TargetsState } from '@/lib/detection';
import { t, type MessageKey } from '@/lib/i18n';
import { SettingsRow, SettingsSection } from './SettingsSection';

const ROWS: { id: DetectionCategory; label: MessageKey; description: MessageKey }[] = [
  { id: 'aiGenerated', label: 'target_ai_title', description: 'target_ai_desc' },
  { id: 'violent', label: 'target_violent_title', description: 'target_violent_desc' },
  { id: 'explicit', label: 'target_explicit_title', description: 'target_explicit_desc' },
];

/** What Elhio looks for. Something always has to be left. */
export function TargetsSection({
  targets,
  onChange,
}: {
  targets: TargetsState;
  onChange: (targets: TargetsState) => void;
}) {
  const activeCount = Object.values(targets).filter(Boolean).length;

  return (
    <SettingsSection title={t('field_targets')} description={t('settings_targets_desc')}>
      {ROWS.map(({ id, label, description }) => (
        <SettingsRow
          key={id}
          label={t(label)}
          description={t(description)}
          control={(labelling) => (
            <Switch
              {...labelling}
              checked={targets[id]}
              disabled={targets[id] && activeCount === 1}
              onCheckedChange={(checked) => onChange({ ...targets, [id]: checked })}
              data-testid={`settings-target-${id}`}
            />
          )}
        />
      ))}
    </SettingsSection>
  );
}
