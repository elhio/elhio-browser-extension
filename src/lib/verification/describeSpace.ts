import type { SpacePublic } from '@/lib/api';
import { t, type MessageKey } from '@/lib/i18n';
import type { EligibilityReason } from './eligibility';

const PROBLEMS: Record<EligibilityReason, MessageKey> = {
  media: 'settings_verification_error_media',
  aiGenerated: 'settings_verification_error_target_ai',
  violent: 'settings_verification_error_target_violent',
  explicit: 'settings_verification_error_target_explicit',
};

/** Why a space doesn't suit the chosen targets, in a sentence. */
export function describeProblem(reason: EligibilityReason): string {
  return t(PROBLEMS[reason]);
}

/** What a space looks for, in one sentence, or its own description when its targets aren't known. */
export function describeSpace(space: Pick<SpacePublic, 'enabled_target_names'> & Partial<Pick<SpacePublic, 'description'>>): string {
  const targets = space.enabled_target_names ?? [];
  if (targets.length === 0) return space.description || t('space_no_description');

  const last = targets[targets.length - 1]!;
  const others = targets.slice(0, -1).join(', ');
  return t('space_looks_for', others ? others + t('space_conj_and') + last : last);
}
