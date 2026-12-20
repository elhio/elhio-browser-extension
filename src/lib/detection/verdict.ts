import { DETECTION_THRESHOLDS } from './thresholds';
import type { DetectionCategory } from './types';

/** What a score means: the three colours, and the three sentences, the website and the menu use. */
export type Verdict = 'none' | 'possible' | 'strong';

/** From here on a score is worth a look, as on the website. */
const POSSIBLE_FROM = 25;

/**
 * From here on a closer check flags an image, as on the website.
 *
 * Lower than the first check's threshold for AI: the model on the device is less sure, so it has to
 * claim more before an image is blurred or hidden for it.
 */
export const CLOSER_CHECK_THRESHOLD = 75;

/**
 * The verdict on a score. `strong` is the one that flags an image.
 *
 * @param category - The target the score is for
 * @param score - Between 0 and 100
 * @param closer - Whether the score is from a closer check, rather than the first one on the device
 */
export function verdictOf(category: DetectionCategory, score: number, closer: boolean): Verdict {
  if (score >= (closer ? CLOSER_CHECK_THRESHOLD : DETECTION_THRESHOLDS[category])) return 'strong';
  return score >= POSSIBLE_FROM ? 'possible' : 'none';
}
