import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';

import { ChoiceCard } from '@/components/ui/ChoiceCard';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Spinner } from '@/components/ui/spinner';
import { t, type MessageKey } from '@/lib/i18n';
import { fetchUserProfile, fetchUserSpaces } from '@/lib/api';
import type { TargetsState } from '@/lib/detection';
import {
  checkSpaceEligibility,
  formatSpaceDescription,
  type EligibilityReason,
} from '@/lib/verification/eligibility';
import { SetupStep } from './SetupStep';

const REASON_KEYS: Record<EligibilityReason, MessageKey> = {
  media: 'setup_verificator_error_media',
  aiGenerated: 'setup_verificator_error_target_ai',
  violent: 'setup_verificator_error_target_violent',
  explicit: 'setup_verificator_error_target_explicit',
};

interface VerificatorSelectionStepProps {
  token: string | null;
  isAuthenticated: boolean;
  selectedSpace: string | null;
  targets: TargetsState;
  onSelect: (spaceId: string) => void;
}

export function VerificatorSelectionStep({
  token,
  isAuthenticated,
  selectedSpace,
  targets,
  onSelect
}: VerificatorSelectionStepProps) {
  const { data: user, isLoading: isUserLoading } = useQuery({
    queryKey: ['userProfile', token],
    queryFn: () => fetchUserProfile(),
    enabled: !!token && isAuthenticated,
    staleTime: 1000 * 60 * 5,
  });

  const { data: spaces = [], isLoading: isSpacesLoading } = useQuery({
    queryKey: ['userSpaces', token, user?.id],
    queryFn: () => fetchUserSpaces(user!.id),
    enabled: !!token && !!user?.id && isAuthenticated,
    staleTime: 1000 * 60 * 5,
  });

  const isLoading = isUserLoading || isSpacesLoading;

  const descriptionLabels = {
    and: t('space_conj_and'),
    mediaImage: t('space_media_image'),
    mediaVideo: t('space_media_video'),
    fallbackModel: t('space_fallback_model'),
    template: t('space_desc_template'),
    noDescFallback: t('setup_verificator_no_desc_fallback'),
  };

  useEffect(() => {
    if (selectedSpace && spaces.length > 0) {
      const activeSpace = spaces.find(s => s.id === selectedSpace);
      if (activeSpace) {
        const { eligible } = checkSpaceEligibility(activeSpace, targets);
        if (!eligible) {
          queueMicrotask(() => {
            onSelect('');
          });
        }
      }
    }
  }, [selectedSpace, spaces, targets, onSelect]);

  return (
    <SetupStep title={t('setup_verificator_heading')} description={t('setup_verificator_subheading')}>
      {isLoading ? (
        <Spinner className="size-6 self-center text-muted-foreground" />
      ) : spaces.length > 0 ? (
        <RadioGroup
          aria-label={t('setup_verificator_heading')}
          value={selectedSpace ?? ''}
          onValueChange={(value) => onSelect(String(value))}
          className="gap-2.5"
        >
          {spaces.map((space) => {
            const { eligible, reason } = checkSpaceEligibility(space, targets);

            return (
              <ChoiceCard
                key={space.id}
                title={space.name}
                description={formatSpaceDescription(space, descriptionLabels)}
                reason={reason ? t(REASON_KEYS[reason]) : undefined}
                control={<RadioGroupItem value={space.id} disabled={!eligible} data-testid={`radio-${space.id}`} />}
              />
            );
          })}
        </RadioGroup>
      ) : (
        <p className="type-body text-muted-foreground">
          {t(isAuthenticated ? 'setup_verificator_no_workspaces' : 'settings_verification_login_required')}
        </p>
      )}
    </SetupStep>
  );
}
