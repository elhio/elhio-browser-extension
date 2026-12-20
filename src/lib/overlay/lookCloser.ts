import { markImageForAction, unmarkImageForAction } from './applyAction';
import { attachBadge } from './attachBadge';
import { trackedImages } from './badgeLayer';
import { getEntry, getSnapshot, runVerify, setVerdict, VERDICT_STATUS } from './store';
import { entryVerdict } from './targetView';

/**
 * Has Elhio look closer at one image, and shows the result on the page as well as in the menu.
 *
 * @param src - The image's resolved URL; every image showing it changes
 */
export async function lookCloser(src: string): Promise<void> {
  await runVerify(src);
  showCloserResult(src);
}

/**
 * Brings the rings, the blur or hide action and the popup's counts in line with a closer result, which
 * replaces the first check's for every target it covers. No-op for an image without one.
 *
 * Also called after a first check: a copy of the image that loads later is checked on the device
 * again, and must not bring the replaced result back.
 */
export function showCloserResult(src: string): void {
  const entry = getEntry(src);
  if (entry?.verify.state !== 'done') return;

  const verdict = entryVerdict(entry, getSnapshot().settings.targets);
  setVerdict(src, verdict);

  for (const image of trackedImages(src)) {
    attachBadge(image, src).setStatus(VERDICT_STATUS[verdict]);
    if (verdict === 'strong') markImageForAction(image);
    else unmarkImageForAction(image);
  }
}
