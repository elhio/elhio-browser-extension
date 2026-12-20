import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';

import { ChoiceCard } from '@/components/ui/ChoiceCard';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Spinner } from '@/components/ui/spinner';
import { t, type MessageKey } from '@/lib/i18n';
import { fetchUserProfile, fetchUserSpaces } from '@/lib/api';
import type { TargetsState } from '@/lib/detection';
import { describeSpace } from '@/lib/verification/describeSpace';
import { checkSpaceEligibility, type EligibilityReason } from '@/lib/verification/eligibility';
import { SetupStep } from './SetupStep';

const REASON_KEYS: Record<EligibilityReason, MessageKey> = {
  media: 'setup_verificator_error_media',
  aiGenerated: 'setup_verificator_error_target_ai',
  violent: 'setup_verificator_error_target_violent',
  explicit: 'setup_verificator_error_target_explicit',
};

interface VerificatorSelectionStepProps {
  token: string | null;
  selectedSpace: string | null;
  targets: TargetsState;
  /** `null` keeps every check on the device. */
  onSelect: (spaceId: string | null) => void;
}

export function VerificatorSelectionStep({
  token,
  selectedSpace,
  targets,
  onSelect
}: VerificatorSelectionStepProps) {
  const { data: user, isLoading: isUserLoading } = useQuery({
    queryKey: ['userProfile', token],
    queryFn: () => fetchUserProfile(),
    enabled: !!token,
    staleTime: 1000 * 60 * 5,
  });

  const { data: spaces = [], isLoading: isSpacesLoading } = useQuery({
    queryKey: ['userSpaces', token, user?.id],
    queryFn: () => fetchUserSpaces(user!.id),
    enabled: !!token && !!user?.id,
    staleTime: 1000 * 60 * 5,
  });

  const isLoading = isUserLoading || isSpacesLoading;

  useEffect(() => {
    if (selectedSpace && spaces.length > 0) {
      const activeSpace = spaces.find(s => s.id === selectedSpace);
      if (activeSpace) {
        const { eligible } = checkSpaceEligibility(activeSpace, targets);
        if (!eligible) {
          queueMicrotask(() => {
            onSelect(null);
          });
        }
      }
    }
  }, [selectedSpace, spaces, targets, onSelect]);

  return (
    <SetupStep title={t('setup_space_heading')} description={t('setup_space_subheading')}>
      {isLoading ? (
        <Spinner className="size-6 self-center text-muted-foreground" />
      ) : (
        <RadioGroup
          aria-label={t('setup_space_heading')}
          value={selectedSpace ?? ''}
          onValueChange={(value) => onSelect(String(value) || null)}
          className="gap-2.5"
        >
          <ChoiceCard
            title={t('space_none_title')}
            description={t('space_none_desc')}
            control={<RadioGroupItem value="" data-testid="radio-no-space" />}
          />
          {spaces.map((space) => {
            const { eligible, reason } = checkSpaceEligibility(space, targets);

            return (
              <ChoiceCard
                key={space.id}
                title={space.name}
                description={describeSpace(space)}
                reason={reason ? t(REASON_KEYS[reason]) : undefined}
                control={<RadioGroupItem value={space.id} disabled={!eligible} data-testid={`radio-${space.id}`} />}
              />
            );
          })}
        </RadioGroup>
      )}
    </SetupStep>
  );
}
