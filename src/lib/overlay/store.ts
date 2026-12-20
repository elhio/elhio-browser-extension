import type { ClassifyImageResult } from '@/lib/messaging/classifyMessages';
import type { TabStats } from '@/lib/messaging/tabStatsMessages';
import type { VerifyImageData, VerifyImageResponse } from '@/lib/messaging/verifyMessages';
import type { VerifyRemedy } from '@/lib/verification/errors';
import type { TargetsState, Verdict } from '@/lib/detection';
import type { DetectionAction } from '@/lib/settings';

/** Visual status of a per-image badge ring (also drives the menu's loading/error chrome). */
export type RingStatus = 'processing' | 'idle' | 'notice' | 'alert' | 'error';

/** How a finished check shows on the ring. Only `alert` counts as flagged. */
export const VERDICT_STATUS = {
  none: 'idle',
  possible: 'notice',
  strong: 'alert',
} as const satisfies Record<Verdict, RingStatus>;

type SuccessResult = Extract<ClassifyImageResult, { status: 'success' }>;

export interface VerifyStateInfo {
  state: 'idle' | 'pending' | 'done' | 'error';
  data?: VerifyImageData;
  error?: string;
  /** Where the user can fix the error, if anywhere. */
  remedy?: VerifyRemedy;
  /**
   * Feedback already given on this result, by target id: whether the result was called right, or
   * `null` when only the API knows. It takes one answer per target.
   */
  feedback?: Readonly<Record<string, boolean | null>>;
  /** Links already made for this result, by target id. The API makes one per target. */
  shares?: Readonly<Record<string, string>>;
}

export interface OverlayEntry {
  src: string;
  element: HTMLImageElement;
  status: RingStatus;
  result?: SuccessResult;
  errorMessage?: string;
  verify: VerifyStateInfo;
}

/** Anchor geometry (viewport coordinates) for positioning the menu near a clicked ring. */
export interface AnchorRect {
  top: number;
  left: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
}

/**
 * The image the menu is open for.
 *
 * @property src - The address every copy of the image shares, which keys its result
 * @property element - The copy whose ring was clicked: uncovering and covering act on it, not on the
 *   other copies
 * @property anchor - Where that copy is visible
 */
export interface OpenTarget {
  src: string;
  element: HTMLImageElement;
  anchor: AnchorRect;
}

/** The snapshot of extension settings the menu needs to decide its actions. */
export interface OverlaySettings {
  targets: TargetsState;
  /** Whether there is a session. The menu needs no more of it, and the tokens stay out of web pages. */
  signedIn: boolean;
  verificatorSpace: string | null;
  detectionAction: DetectionAction;
}

/** The immutable view the React menu reads via `useSyncExternalStore`. */
export interface MenuSnapshot {
  openTarget: OpenTarget | null;
  entry: OverlayEntry | null;
  settings: OverlaySettings;
}

const entries = new Map<string, OverlayEntry>();
let openTarget: OpenTarget | null = null;
let settings: OverlaySettings = {
  targets: { aiGenerated: true, violent: true, explicit: true },
  signedIn: false,
  verificatorSpace: null,
  detectionAction: 'mark',
};
let verifyTransport: ((src: string) => Promise<VerifyImageResponse>) | null = null;

const listeners = new Set<() => void>();
let snapshot: MenuSnapshot = computeSnapshot();

function computeSnapshot(): MenuSnapshot {
  return {
    openTarget,
    entry: openTarget ? entries.get(openTarget.src) ?? null : null,
    settings,
  };
}

/** Rebuilds the cached snapshot (new reference) and notifies subscribers. */
function emit(): void {
  snapshot = computeSnapshot();
  for (const listener of listeners) listener();
}

export function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getSnapshot(): MenuSnapshot {
  return snapshot;
}

function ensureEntry(src: string, element: HTMLImageElement): OverlayEntry {
  const existing = entries.get(src);
  if (existing) {
    existing.element = element;
    return existing;
  }
  const entry: OverlayEntry = { src, element, status: 'processing', verify: { state: 'idle' } };
  entries.set(src, entry);
  return entry;
}

// ---- Content-script facing setters ----

export function markProcessing(src: string, element: HTMLImageElement): void {
  const entry = ensureEntry(src, element);
  entry.status = 'processing';
  entry.result = undefined;
  entry.errorMessage = undefined;
  // A closer result stays: only another copy of the image has turned up (see `showCloserResult`).
  if (entry.verify.state !== 'done') entry.verify = { state: 'idle' };
  emit();
}

export function setResult(src: string, element: HTMLImageElement, result: SuccessResult): OverlayEntry {
  const entry = ensureEntry(src, element);
  entry.status = 'idle';
  entry.result = result;
  entry.errorMessage = undefined;
  emit();
  return entry;
}

export function setErrorState(src: string, element: HTMLImageElement, message: string): void {
  const entry = ensureEntry(src, element);
  entry.status = 'error';
  entry.errorMessage = message;
  emit();
}

/** Sets what a finished check made of an image. */
export function setVerdict(src: string, verdict: Verdict): void {
  const entry = entries.get(src);
  if (!entry) return;
  entry.status = VERDICT_STATUS[verdict];
  entry.errorMessage = undefined;
  emit();
}

export function getEntry(src: string): OverlayEntry | undefined {
  return entries.get(src);
}

export function updateSettings(next: OverlaySettings): void {
  settings = next;
  emit();
}

export function setVerifyTransport(fn: (src: string) => Promise<VerifyImageResponse>): void {
  verifyTransport = fn;
}

/**
 * Per-page scan counts for the popup footer: `checked` is images that finished a successful scan
 * (`idle`, `notice` or `alert`), `flagged` is the detected subset (`alert`). In-flight (`processing`) and failed
 * (`error`) images are excluded, so `flagged <= checked`.
 */
export function getPageStats(): TabStats {
  let checked = 0;
  let flagged = 0;
  for (const entry of entries.values()) {
    if (entry.status === 'alert') {
      checked++;
      flagged++;
    } else if (entry.status === 'idle' || entry.status === 'notice') {
      checked++;
    }
  }
  return { checked, flagged };
}

/** Drops all tracked entries and closes the menu (page navigation / feature disabled). */
export function clearOverlayState(): void {
  entries.clear();
  openTarget = null;
  emit();
}

// ---- Menu facing actions ----

/** Sub-pixel anchor drift that is not worth a re-render. */
const ANCHOR_EPSILON_PX = 0.5;

export function openMenu(src: string, element: HTMLImageElement, anchor: AnchorRect): void {
  openTarget = { src, element, anchor };
  emit();
}

/**
 * Moves the open menu's anchor. Called from the badge layer's reposition pass, i.e. potentially on
 * every scroll frame, so an unchanged anchor must not `emit()` — that would re-render the menu
 * continuously while the page scrolls past a `position: fixed` image whose rect never moves.
 */
export function updateAnchor(element: HTMLImageElement, anchor: AnchorRect): void {
  if (openTarget?.element !== element) return;

  const previous = openTarget.anchor;
  const unchanged =
    Math.abs(previous.top - anchor.top) < ANCHOR_EPSILON_PX &&
    Math.abs(previous.left - anchor.left) < ANCHOR_EPSILON_PX &&
    Math.abs(previous.width - anchor.width) < ANCHOR_EPSILON_PX &&
    Math.abs(previous.height - anchor.height) < ANCHOR_EPSILON_PX;
  if (unchanged) return;

  openTarget = { ...openTarget, anchor };
  emit();
}

export function closeMenu(): void {
  if (openTarget) {
    openTarget = null;
    emit();
  }
}

/** Remembers the feedback given on a target's closer result. */
export function recordFeedback(src: string, targetId: string, isPositive: boolean | null): void {
  const entry = entries.get(src);
  if (entry?.verify.state !== 'done') return;
  entry.verify = { ...entry.verify, feedback: { ...entry.verify.feedback, [targetId]: isPositive } };
  emit();
}

/** Remembers the link made for a target's closer result. */
export function recordShare(src: string, targetId: string, url: string): void {
  const entry = entries.get(src);
  if (entry?.verify.state !== 'done') return;
  entry.verify = { ...entry.verify, shares: { ...entry.verify.shares, [targetId]: url } };
  emit();
}

/** Forgets a failed closer check, so that it can be tried again. */
export function clearVerifyError(src: string): void {
  const entry = entries.get(src);
  if (entry?.verify.state !== 'error') return;
  entry.verify = { state: 'idle' };
  emit();
}

/** Runs external verification for a src, driving the entry's verify state (single-flight). */
export async function runVerify(src: string): Promise<void> {
  const entry = entries.get(src);
  if (!entry || !verifyTransport || entry.verify.state === 'pending') return;

  entry.verify = { state: 'pending' };
  emit();

  try {
    const response = await verifyTransport(src);
    entry.verify = response.success
      ? { state: 'done', data: response.data }
      : { state: 'error', error: response.error, remedy: response.remedy };
  } catch (error) {
    // The message never arrived, as after an update of the extension under this page
    console.warn('[Elhio] Could not ask for a closer check:', error);
    entry.verify = { state: 'error' };
  }
  emit();
}
