import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import type { DetectionCategory, TargetsState } from '@/lib/detection';
import { t, type MessageKey } from '@/lib/i18n';
import { FieldRow, ROW_TRIGGER } from './FieldRow';

const NAMES: Record<DetectionCategory, MessageKey> = {
  aiGenerated: 'badge_category_ai',
  violent: 'badge_category_violent',
  explicit: 'badge_category_explicit',
};
const ALL = Object.keys(NAMES) as DetectionCategory[];

/** The first choice by name and how many more there are, or that it is all of them. */
function summarize(chosen: DetectionCategory[]): string {
  if (chosen.length === ALL.length) return t('popover_targets_all');
  const [first, ...rest] = ALL.filter((target) => chosen.includes(target));
  if (!first) return '';
  return rest.length > 0 ? `${t(NAMES[first])} +${rest.length}` : t(NAMES[first]);
}

/** What Elhio looks for. Something always has to be left. */
export function TargetsField({
  targets,
  onChange,
}: {
  targets: TargetsState;
  onChange: (targets: TargetsState) => void;
}) {
  const choose = (chosen: DetectionCategory[]) => {
    if (chosen.length === 0) return;
    onChange({
      aiGenerated: chosen.includes('aiGenerated'),
      violent: chosen.includes('violent'),
      explicit: chosen.includes('explicit'),
    });
  };

  return (
    <FieldRow label={t('field_targets')}>
      {(labelling) => (
        <Select multiple value={ALL.filter((target) => targets[target])} onValueChange={choose}>
          <SelectTrigger className={ROW_TRIGGER} data-testid="popup-targets-summary" {...labelling}>
            <SelectValue>{summarize}</SelectValue>
          </SelectTrigger>
          <SelectContent alignItemWithTrigger={false} align="end">
            <SelectGroup>
              {ALL.map((target) => (
                <SelectItem key={target} value={target} data-testid={`popup-target-${target}`}>
                  {t(NAMES[target])}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      )}
    </FieldRow>
  );
}
