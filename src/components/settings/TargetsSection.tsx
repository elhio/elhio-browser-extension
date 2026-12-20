import { Switch } from '@/components/ui/switch';
import type { TargetsState } from '@/lib/detection';
import { t } from '@/lib/i18n';
import { TARGET_CHOICES } from '@/lib/settings/choices';
import { SettingsRow, SettingsSection } from './SettingsSection';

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
      {TARGET_CHOICES.map(({ id, title, description }) => (
        <SettingsRow
          key={id}
          label={t(title)}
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
