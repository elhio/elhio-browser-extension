import { ChoiceCard } from '@/components/ui/ChoiceCard';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { t, type MessageKey } from '@/lib/i18n';
import type { DetectionAction } from '@/lib/settings';
import { SetupStep } from './SetupStep';

const CHOICES: { id: DetectionAction; title: MessageKey; description: MessageKey }[] = [
  { id: 'mark', title: 'action_mark_title', description: 'action_mark_desc' },
  { id: 'blur', title: 'action_blur_title', description: 'action_blur_desc' },
  { id: 'hide', title: 'action_hide_title', description: 'action_hide_desc' },
];

interface ActionSelectionStepProps {
  action: DetectionAction;
  onSelect: (action: DetectionAction) => void;
}

export function ActionSelectionStep({ action, onSelect }: ActionSelectionStepProps) {
  return (
    <SetupStep title={t('setup_action_heading')}>
      <RadioGroup
        aria-label={t('setup_action_heading')}
        value={action}
        onValueChange={(value) => onSelect(value as DetectionAction)}
        className="gap-2.5"
      >
        {CHOICES.map(({ id, title, description }) => (
          <ChoiceCard
            key={id}
            title={t(title)}
            description={t(description)}
            control={<RadioGroupItem value={id} data-testid={`radio-${id}`} />}
          />
        ))}
      </RadioGroup>
    </SetupStep>
  );
}
