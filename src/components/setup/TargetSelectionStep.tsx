import { ChoiceCard } from '@/components/ui/ChoiceCard';
import { Checkbox } from '@/components/ui/checkbox';
import { t } from '@/lib/i18n';
import type { DetectionCategory, TargetsState } from '@/lib/detection';
import { TARGET_CHOICES } from '@/lib/settings/choices';
import { SetupStep } from './SetupStep';

interface TargetSelectionStepProps {
  targets: TargetsState;
  onToggle: (targetId: DetectionCategory) => void;
}

export function TargetSelectionStep({ targets, onToggle }: TargetSelectionStepProps) {
  return (
    <SetupStep title={t('setup_targets_heading')}>
      <div role="group" aria-label={t('setup_targets_heading')} className="flex flex-col gap-2.5">
        {TARGET_CHOICES.map(({ id, title, description }) => (
          <ChoiceCard
            key={id}
            title={t(title)}
            description={t(description)}
            control={
              <Checkbox checked={targets[id]} onCheckedChange={() => onToggle(id)} data-testid={`checkbox-${id}`} />
            }
          />
        ))}
      </div>
    </SetupStep>
  );
}
