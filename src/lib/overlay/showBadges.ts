import type { ClassifyImageResult } from '@/lib/messaging/classifyMessages';
import type { ImageCandidate } from '@/lib/images';
import { t } from '@/lib/i18n';
import { attachBadge } from './attachBadge';
import { getSnapshot, markProcessing, setErrorState, setResult, setVerdict, VERDICT_STATUS } from './store';
import { entryVerdict } from './targetView';

/** Marks a single image's ring + menu state as failed (transport/timeout errors). */
export function showBadgeError(src: string, element: HTMLImageElement, message: string): void {
  attachBadge(element, src).setStatus('error');
  setErrorState(src, element, message);
}

/**
 * Immediately attaches a spinning ring to newly discovered images and marks them processing.
 */
export function markBadgesProcessing(
  candidates: readonly ImageCandidate[],
  elementsBySrc: ReadonlyMap<string, readonly HTMLImageElement[]>
): void {
  for (const candidate of candidates) {
    for (const element of elementsBySrc.get(candidate.src) ?? []) {
      attachBadge(element, candidate.src).setStatus('processing');
      markProcessing(candidate.src, element);
    }
  }
}

/**
 * Applies a finished classification result to an image's ring and the shared menu store.
 * Verification is no longer triggered here — the menu starts it on demand.
 */
export function updateBadges(
  results: readonly ClassifyImageResult[],
  elementsBySrc: ReadonlyMap<string, readonly HTMLImageElement[]>
): void {
  for (const result of results) {
    // One classification, but every element showing that URL gets its own ring updated
    for (const element of elementsBySrc.get(result.src) ?? []) {
      const badge = attachBadge(element, result.src);

      if (result.status === 'error') {
        badge.setStatus('error');
        // The technical reason is in the background's log
        setErrorState(result.src, element, t('badge_error_analyze'));
        continue;
      }

      const entry = setResult(result.src, element, result);
      const verdict = entryVerdict(entry, getSnapshot().settings.targets);
      setVerdict(result.src, verdict);
      badge.setStatus(VERDICT_STATUS[verdict]);
    }
  }
}
