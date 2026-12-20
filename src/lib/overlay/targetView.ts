import { verdictOf, type DetectionCategory, type TargetsState, type Verdict } from '@/lib/detection';
import { t, type MessageKey } from '@/lib/i18n';
import type { OverlayEntry } from './store';

/** The resolved view of one target tab (score/label/description), for the menu to render. */
export interface TargetView {
  score: number;
  verdict: Verdict;
  label: string;
  description: string;
  pending: boolean;
}

const LABEL_KEYS: Record<DetectionCategory, Record<Verdict, MessageKey>> = {
  aiGenerated: {
    none: 'menu_signal_none_ai',
    possible: 'menu_signal_possible_ai',
    strong: 'menu_signal_strong_ai',
  },
  violent: {
    none: 'menu_signal_none_violent',
    possible: 'menu_signal_possible_violent',
    strong: 'menu_signal_strong_violent',
  },
  explicit: {
    none: 'menu_signal_none_explicit',
    possible: 'menu_signal_possible_explicit',
    strong: 'menu_signal_strong_explicit',
  },
};

/** From the least to the most serious. */
const VERDICTS: readonly Verdict[] = ['none', 'possible', 'strong'];

/**
 * Resolves what a target tab should show. A completed closer check replaces the first one's result for
 * any category its returned items map to.
 */
export function resolveTargetView(category: DetectionCategory, entry: OverlayEntry | null): TargetView {
  const verify = entry?.verify;

  if (verify?.state === 'done' && verify.data) {
    const item = verify.data.results.find((result) => result.category === category);
    if (item) {
      return {
        score: item.score,
        verdict: verdictOf(category, item.score, true),
        label: item.label,
        description: item.description ?? '',
        pending: false,
      };
    }
  }

  const score = entry?.result?.categories?.[category]?.confidence ?? 0;
  const verdict = verdictOf(category, score, false);
  return {
    score,
    verdict,
    label: t(LABEL_KEYS[category][verdict]),
    description: '',
    pending: verify?.state === 'pending',
  };
}

/**
 * The verdict on an image as a whole: the most serious one over the targets the user has switched on.
 * A closer result decides for the targets it covers, the first check for the others.
 */
export function entryVerdict(entry: OverlayEntry, targets: TargetsState): Verdict {
  const found = (Object.keys(targets) as DetectionCategory[])
    .filter((category) => targets[category])
    .map((category) => VERDICTS.indexOf(resolveTargetView(category, entry).verdict));
  return VERDICTS[Math.max(0, ...found)]!;
}
