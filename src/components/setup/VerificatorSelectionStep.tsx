import { useQuery } from '@tanstack/react-query';

import { ChoiceCard } from '@/components/ui/ChoiceCard';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Spinner } from '@/components/ui/spinner';
import type { KnownSpace } from '@/lib/account/lastAccount';
import { profileQuery, useSpaces } from '@/lib/account/useAccount';
import { t } from '@/lib/i18n';
import type { TargetsState } from '@/lib/detection';
import { describeProblem, describeSpace } from '@/lib/verification/describeSpace';
import { checkSpaceEligibility } from '@/lib/verification/eligibility';
import { SetupStep } from './SetupStep';

interface VerificatorSelectionStepProps {
  /** Who is signed in (see `sessionKey`). */
  session: string;
  selectedSpace: string | null;
  targets: TargetsState;
  /** `null` keeps every check on the device. */
  onSelect: (space: KnownSpace | null) => void;
}

/** The space that closer checks run in. A space that doesn't suit the targets can't be chosen. */
export function VerificatorSelectionStep({ session, selectedSpace, targets, onSelect }: VerificatorSelectionStepProps) {
  const user = useQuery(profileQuery(session));
  const { spaces, isUnavailable } = useSpaces(session, user.data?.id);
  // Without the profile or the spaces, only "None" is left to choose
  const isLoading = user.isLoading || (!!user.data && !spaces && !isUnavailable);
  const list = spaces ?? [];

  return (
    <SetupStep title={t('setup_space_heading')} description={t('setup_space_subheading')}>
      {isLoading ? (
        <Spinner className="size-6 self-center text-muted-foreground" />
      ) : (
        <RadioGroup
          aria-label={t('setup_space_heading')}
          value={selectedSpace ?? ''}
          onValueChange={(value) => onSelect(list.find(({ id }) => id === value) ?? null)}
          className="gap-2.5"
        >
          <ChoiceCard
            title={t('space_none_title')}
            description={t('space_none_desc')}
            control={<RadioGroupItem value="" data-testid="radio-no-space" />}
          />
          {list.map((space) => {
            const { eligible, reason } = checkSpaceEligibility(space, targets);

            return (
              <ChoiceCard
                key={space.id}
                title={space.name}
                description={describeSpace(space)}
                reason={reason && describeProblem(reason)}
                control={<RadioGroupItem value={space.id} disabled={!eligible} data-testid={`radio-${space.id}`} />}
              />
            );
          })}
        </RadioGroup>
      )}
    </SetupStep>
  );
}
