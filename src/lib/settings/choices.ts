import type { DetectionCategory } from '@/lib/detection';
import type { MessageKey } from '@/lib/i18n';
import type { DetectionAction } from './store';

/**
 * A choice in the words every surface uses: a title and a description in the setup and the settings, a
 * short name in the popup and the menu on an image.
 */
export interface ChoiceText<Id extends string> {
  id: Id;
  title: MessageKey;
  description: MessageKey;
  short: MessageKey;
}

/** What Elhio looks for, in the order every surface lists it. */
export const TARGET_CHOICES: readonly ChoiceText<DetectionCategory>[] = [
  { id: 'aiGenerated', title: 'target_ai_title', description: 'target_ai_desc', short: 'badge_category_ai' },
  { id: 'violent', title: 'target_violent_title', description: 'target_violent_desc', short: 'badge_category_violent' },
  { id: 'explicit', title: 'target_explicit_title', description: 'target_explicit_desc', short: 'badge_category_explicit' },
];

/** The targets in their order. */
export const DETECTION_CATEGORIES: readonly DetectionCategory[] = TARGET_CHOICES.map(({ id }) => id);

/** The short name of each target. */
export const TARGET_NAME_KEYS = Object.fromEntries(
  TARGET_CHOICES.map(({ id, short }) => [id, short])
) as Record<DetectionCategory, MessageKey>;

/** What happens to a flagged image. */
export const ACTION_CHOICES: readonly ChoiceText<DetectionAction>[] = [
  { id: 'mark', title: 'action_mark_title', description: 'action_mark_desc', short: 'popover_action_mark' },
  { id: 'blur', title: 'action_blur_title', description: 'action_blur_desc', short: 'popover_action_blur' },
  { id: 'hide', title: 'action_hide_title', description: 'action_hide_desc', short: 'popover_action_hide' },
];

/** The check on the device: `full` with the model on the device, `quick` with the image file's details only. */
export type Check = 'full' | 'quick';

export const CHECK_CHOICES: readonly ChoiceText<Check>[] = [
  { id: 'full', title: 'check_full_title', description: 'check_full_desc', short: 'popover_check_full' },
  { id: 'quick', title: 'check_quick_title', description: 'check_quick_desc', short: 'popover_check_quick' },
];

/** The check that the stored `useDetectorLocalModel` stands for. */
export function checkOf(useDetectorLocalModel: boolean): Check {
  return useDetectorLocalModel ? 'full' : 'quick';
}
