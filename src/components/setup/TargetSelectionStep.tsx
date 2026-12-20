import { ChoiceCard } from '@/components/ui/ChoiceCard';
import { Checkbox } from '@/components/ui/checkbox';
import { t, type MessageKey } from '@/lib/i18n';
import type { DetectionCategory, TargetsState } from '@/lib/detection';
import { SetupStep } from './SetupStep';

const CHOICES: { id: DetectionCategory; title: MessageKey; description: MessageKey }[] = [
  { id: 'aiGenerated', title: 'target_ai_title', description: 'target_ai_desc' },
  { id: 'violent', title: 'target_violent_title', description: 'target_violent_desc' },
  { id: 'explicit', title: 'target_explicit_title', description: 'target_explicit_desc' },
];

interface TargetSelectionStepProps {
  targets: TargetsState;
  onToggle: (targetId: DetectionCategory) => void;
}

export function TargetSelectionStep({ targets, onToggle }: TargetSelectionStepProps) {
  return (
    <SetupStep title={t('setup_targets_heading')}>
      <div role="group" aria-label={t('setup_targets_heading')} className="flex flex-col gap-2.5">
        {CHOICES.map(({ id, title, description }) => (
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
