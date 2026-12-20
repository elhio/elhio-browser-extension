import type { KnownSpace } from '@/lib/account/lastAccount';
import type { SpacePublic } from '@/lib/api';
import type { TargetsState } from '@/lib/detection';
import { t, type MessageKey } from '@/lib/i18n';
import { checkSpaceEligibility, type EligibilityReason } from './eligibility';

/** Why a space doesn't suit the chosen targets: a sentence, and a few words for under its name in a list. */
const PROBLEMS: Record<EligibilityReason, { sentence: MessageKey; short: MessageKey }> = {
  media: { sentence: 'settings_verification_error_media', short: 'popover_space_no_images' },
  aiGenerated: { sentence: 'settings_verification_error_target_ai', short: 'popover_space_no_ai' },
  violent: { sentence: 'settings_verification_error_target_violent', short: 'popover_space_no_violent' },
  explicit: { sentence: 'settings_verification_error_target_explicit', short: 'popover_space_no_explicit' },
};

/**
 * Why a space doesn't suit the chosen targets.
 *
 * @param reason - What it doesn't check
 * @param short - A few words instead of a sentence
 */
export function describeProblem(reason: EligibilityReason, { short = false } = {}): string {
  return t(PROBLEMS[reason][short ? 'short' : 'sentence']);
}

/**
 * What is wrong with the chosen space, if anything: it is gone (deleted, or the user left it), or it
 * doesn't suit the targets. Either way it stays chosen until the user picks another.
 *
 * @param spaces - The user's spaces
 * @param spaceId - The chosen one, `null` for none
 * @param targets - The targets the user has switched on
 */
export function describeChosenSpace(
  spaces: readonly KnownSpace[],
  spaceId: string | null,
  targets: TargetsState
): string | undefined {
  if (!spaceId) return undefined;
  const chosen = spaces.find(({ id }) => id === spaceId);
  if (!chosen) return t('verify_error_space_gone');
  const { reason } = checkSpaceEligibility(chosen, targets);
  return reason && describeProblem(reason);
}

/** What a space looks for, in one sentence, or its own description when its targets aren't known. */
export function describeSpace(space: Pick<SpacePublic, 'enabled_target_names'> & Partial<Pick<SpacePublic, 'description'>>): string {
  const targets = space.enabled_target_names ?? [];
  if (targets.length === 0) return space.description || t('space_no_description');

  const last = targets[targets.length - 1]!;
  const others = targets.slice(0, -1).join(', ');
  return t('space_looks_for', others ? others + t('space_conj_and') + last : last);
}
