import { ChoiceCard } from '@/components/ui/ChoiceCard';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { t } from '@/lib/i18n';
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
        value={useDetectorLocalModel ? 'full' : 'quick'}
        onValueChange={(value) => onSelect(value === 'full')}
        className="gap-2.5"
      >
        <ChoiceCard
          title={t('check_full_title')}
          description={t('check_full_desc')}
          control={<RadioGroupItem value="full" data-testid="radio-full" />}
        />
        <ChoiceCard
          title={t('check_quick_title')}
          description={t('check_quick_desc')}
          control={<RadioGroupItem value="quick" data-testid="radio-quick" />}
        />
      </RadioGroup>
    </SetupStep>
  );
}
