import { ChoiceCard } from '@/components/ui/ChoiceCard';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { t } from '@/lib/i18n';
import { CHECK_CHOICES, checkOf } from '@/lib/settings/choices';
import { SetupStep } from './SetupStep';

interface DetectorSelectionStepProps {
  useDetectorLocalModel: boolean;
  onSelect: (useDetectorLocalModel: boolean) => void;
}

export function DetectorSelectionStep({ useDetectorLocalModel, onSelect }: DetectorSelectionStepProps) {
  return (
    <SetupStep title={t('setup_check_heading')}>
      <RadioGroup
        aria-label={t('setup_check_heading')}
        value={checkOf(useDetectorLocalModel)}
        onValueChange={(value) => onSelect(value === 'full')}
        className="gap-2.5"
      >
        {CHECK_CHOICES.map(({ id, title, description }) => (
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
