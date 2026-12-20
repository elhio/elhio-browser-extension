import { ChoiceCard } from '@/components/ui/ChoiceCard';
import { Switch } from '@/components/ui/switch';
import { t } from '@/lib/i18n';
import { SetupStep } from './SetupStep';

interface DetectorSelectionStepProps {
  useDetectorLocalModel: boolean;
  onToggle: () => void;
}

export function DetectorSelectionStep({ useDetectorLocalModel, onToggle }: DetectorSelectionStepProps) {
  return (
    <SetupStep title={t('setup_detector_heading')} description={t('setup_detector_subheading')}>
      <div className="flex flex-col gap-2.5">
        <ChoiceCard
          title={t('setup_detector_metadata_title')}
          description={t('setup_detector_metadata_desc')}
          control={<Switch checked disabled data-testid="toggle-detector_metadata" />}
        />
        <ChoiceCard
          title={t('setup_detector_lens_title')}
          description={t('setup_detector_lens_desc')}
          control={
            <Switch
              checked={useDetectorLocalModel}
              onCheckedChange={onToggle}
              data-testid="toggle-detector_lens_mobile"
            />
          }
        />
      </div>
    </SetupStep>
  );
}
