import { ChoiceCard } from '@/components/ui/ChoiceCard';
import { Checkbox } from '@/components/ui/checkbox';
import { t, type MessageKey } from '@/lib/i18n';
import type { DetectionCategory, TargetsState } from '@/lib/detection';
import { SetupStep } from './SetupStep';

const CHOICES: { id: DetectionCategory; title: MessageKey; description: MessageKey }[] = [
  { id: 'aiGenerated', title: 'setup_target_ai_title', description: 'setup_target_ai_desc' },
  { id: 'violent', title: 'setup_target_violent_title', description: 'setup_target_violent_desc' },
  { id: 'explicit', title: 'setup_target_explicit_title', description: 'setup_target_explicit_desc' },
];

interface TargetSelectionStepProps {
  targets: TargetsState;
  onToggle: (targetId: DetectionCategory) => void;
}

export function TargetSelectionStep({ targets, onToggle }: TargetSelectionStepProps) {
  return (
    <SetupStep title={t('setup_targets_heading')} description={t('setup_targets_subheading')}>
      <div className="flex flex-col gap-2.5">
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
