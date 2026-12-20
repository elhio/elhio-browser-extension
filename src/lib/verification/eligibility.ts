import type { SpacePublic } from '@/lib/api';
import type { DetectionCategory, TargetsState } from '@/lib/detection';

/**
 * The target names (as returned by the backend, per locale) that count as each detection
 * category. Matching is driven by category key
 * rather than a localized display string.
 */
const SPACE_TARGET_NAMES: Record<DetectionCategory, string[]> = {
  aiGenerated: ['AI-Generated', 'AI-Generiert', 'KI-generiert'],
  violent: ['Violent', 'Gewalttätig'],
  explicit: ['Explicit', 'Explizit'],
};

/**
 * Maps an external verification target label (e.g. "AI-Generated", "Gewalttätig") back
 * to the detection category it covers, or `null` if it matches no known category.
 */
export function categoryForTargetName(label: string): DetectionCategory | null {
  const normalized = label.trim().toLowerCase();
  for (const category of Object.keys(SPACE_TARGET_NAMES) as DetectionCategory[]) {
    if (SPACE_TARGET_NAMES[category].some((name) => name.toLowerCase() === normalized)) {
      return category;
    }
  }
  return null;
}

/**
 * Why a space is not usable: either it doesn't support images, or it is missing
 * one of the user's enabled detection categories.
 */
export type EligibilityReason = 'media' | DetectionCategory;

export interface SpaceEligibility {
  eligible: boolean;
  reason?: EligibilityReason;
}

/**
 * Checks whether a verification space supports image media and every target the
 * user has enabled. Returns a semantic `reason` the caller localizes itself.
 */
export function checkSpaceEligibility(
  space: Pick<SpacePublic, 'enabled_media' | 'enabled_target_names'>,
  targets: TargetsState
): SpaceEligibility {
  if (!space.enabled_media?.includes('image')) {
    return { eligible: false, reason: 'media' };
  }

  const enabledTargetNames = space.enabled_target_names || [];

  for (const category of Object.keys(SPACE_TARGET_NAMES) as DetectionCategory[]) {
    const covered = enabledTargetNames.some((name) => categoryForTargetName(name) === category);
    if (targets[category] && !covered) {
      return { eligible: false, reason: category };
    }
  }

  return { eligible: true };
}
