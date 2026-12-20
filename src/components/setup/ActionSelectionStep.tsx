import { ChoiceCard } from '@/components/ui/ChoiceCard';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { t } from '@/lib/i18n';
import type { DetectionAction } from '@/lib/settings';
import { ACTION_CHOICES } from '@/lib/settings/choices';
import { SetupStep } from './SetupStep';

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
        {ACTION_CHOICES.map(({ id, title, description }) => (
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
