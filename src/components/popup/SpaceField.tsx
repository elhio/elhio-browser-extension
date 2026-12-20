import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import type { KnownSpace } from '@/lib/account/lastAccount';
import type { TargetsState } from '@/lib/detection';
import { t } from '@/lib/i18n';
import { describeChosenSpace, describeProblem } from '@/lib/verification/describeSpace';
import { checkSpaceEligibility } from '@/lib/verification/eligibility';
import { FieldRow, ROW_TRIGGER } from './FieldRow';

const NONE = 'none';

/**
 * The space that closer checks run in. Only for people who are logged in.
 *
 * The chosen space may be gone, or another choice of targets may leave it unsuitable. Then the field says so.
 *
 * @property spaces - The user's spaces, absent while they load
 * @property isUnavailable - Whether they couldn't be loaded
 */
export function SpaceField({
  spaces,
  isUnavailable,
  value,
  targets,
  onChange,
}: {
  spaces: KnownSpace[] | undefined;
  isUnavailable: boolean;
  value: string | null;
  targets: TargetsState;
  onChange: (spaceId: string | null) => void;
}) {
  if (!spaces) {
    return (
      <FieldRow label={t('field_space')} note={isUnavailable ? t('settings_verification_unavailable') : undefined}>
        {() => (
          <div className="flex h-9 items-center" aria-busy={!isUnavailable}>
            {!isUnavailable && <Skeleton className="h-4 w-20" />}
          </div>
        )}
      </FieldRow>
    );
  }

  const chosen = spaces.find(({ id }) => id === value);

  return (
    <FieldRow label={t('field_space')} note={describeChosenSpace(spaces, value, targets)}>
      {(labelling) => (
        <Select value={chosen?.id ?? NONE} onValueChange={(next) => next && onChange(next === NONE ? null : next)}>
          <SelectTrigger className={ROW_TRIGGER} data-testid="popup-space-summary" {...labelling}>
            <SelectValue>
              {() => <span className="truncate">{chosen?.name ?? t('space_none')}</span>}
            </SelectValue>
          </SelectTrigger>
          <SelectContent alignItemWithTrigger={false} align="end" className="w-auto max-w-64">
            <SelectGroup>
              <SelectItem value={NONE} data-testid="popup-space-none">
                {t('space_none')}
              </SelectItem>
              {spaces.map((space) => {
                const { reason } = checkSpaceEligibility(space, targets);
                return (
                  <SelectItem
                    key={space.id}
                    value={space.id}
                    disabled={!!reason}
                    data-testid={`popup-space-${space.id}`}
                  >
                    <span className="flex min-w-0 flex-col whitespace-normal">
                      <span>{space.name}</span>
                      {reason && <span className="text-xs">{describeProblem(reason, { short: true })}</span>}
                    </span>
                  </SelectItem>
                );
              })}
            </SelectGroup>
          </SelectContent>
        </Select>
      )}
    </FieldRow>
  );
}
