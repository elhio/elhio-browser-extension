import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import type { KnownSpace } from '@/lib/account/lastAccount';
import type { TargetsState } from '@/lib/detection';
import { t } from '@/lib/i18n';
import { describeChosenSpace, describeProblem, describeSpace } from '@/lib/verification/describeSpace';
import { checkSpaceEligibility } from '@/lib/verification/eligibility';
import { ChoiceRows } from './ChoiceRows';
import { ActionRow, SettingsSection } from './SettingsSection';

const NONE = 'none';

/**
 * The space that closer checks run in.
 *
 * The chosen space may be gone, or another choice of targets may leave it unsuitable. Then it stays chosen
 * and says so, as in the popup.
 *
 * @property spaces - The user's spaces, absent while they load
 * @property isUnavailable - Whether they couldn't be loaded
 */
export function SpaceSection({
  isLoggedIn,
  spaces,
  isUnavailable,
  onRetry,
  value,
  targets,
  onChange,
}: {
  isLoggedIn: boolean;
  spaces: KnownSpace[] | undefined;
  isUnavailable: boolean;
  onRetry: () => void;
  value: string | null;
  targets: TargetsState;
  onChange: (spaceId: string | null) => void;
}) {
  const content = () => {
    if (!isLoggedIn) {
      // The log-in itself is in the bar at the top
      return (
        <p className="py-2 type-body" data-testid="settings-space-login-note">
          {t('settings_space_login')}
        </p>
      );
    }

    if (isUnavailable) {
      return (
        <ActionRow
          action={
            <Button variant="outline" size="sm" onClick={onRetry} data-testid="settings-space-retry">
              {t('settings_account_retry')}
            </Button>
          }
        >
          {t('settings_verification_unavailable')}
        </ActionRow>
      );
    }

    if (!spaces) {
      return (
        <div className="flex flex-col" aria-busy="true">
          {[1, 2].map((row) => (
            <div key={row} className="flex min-h-13 flex-col justify-center gap-2 py-2">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-3 w-56" />
            </div>
          ))}
        </div>
      );
    }

    if (spaces.length === 0) {
      return <p className="py-2 type-body">{t('settings_verification_no_workspaces')}</p>;
    }

    const chosen = spaces.find(({ id }) => id === value);
    // A space that is gone shows as none, which says why
    const gone = !chosen ? describeChosenSpace(spaces, value, targets) : undefined;

    return (
      <ChoiceRows
        label={t('field_space')}
        value={chosen?.id ?? NONE}
        choices={[
          { id: NONE, title: t('space_none'), description: t('settings_space_none_desc'), problem: gone },
          ...spaces.map((space) => {
            const { reason } = checkSpaceEligibility(space, targets);
            return {
              id: space.id,
              title: space.name,
              description: describeSpace(space),
              problem: reason && describeProblem(reason),
            };
          }),
        ]}
        onChange={(id) => onChange(id === NONE ? null : id)}
        testId="settings-space"
      />
    );
  };

  return (
    <SettingsSection id="spaces" title={t('field_space')} description={t('settings_space_desc')}>
      {content()}
    </SettingsSection>
  );
}
