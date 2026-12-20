import { browser } from 'wxt/browser';
import { createElement } from 'react';
import ReactDOM from 'react-dom/client';

import '@/assets/menu.css';
import { BadgeMenu } from '@/components/overlay/BadgeMenu';
import {
  byHttpSource,
  bySupportedFormat,
  byMinRenderedSize,
  toSerializableCandidate,
  watchPageImages
} from '@/lib/images';
import type { ImageCandidate } from '@/lib/images';
import { reportColorScheme } from '@/lib/messaging/colorSchemeMessages';
import {
  CLASSIFY_IMAGE_MESSAGE,
  isClassifyResultPush,
  type ClassifyImageRequest,
  type ClassifyImageResponse
} from '@/lib/messaging/classifyMessages';
import {
  VERIFY_IMAGE_MESSAGE,
  type VerifyImageRequest,
  type VerifyImageResponse
} from '@/lib/messaging/verifyMessages';
import { isGetTabStatsRequest } from '@/lib/messaging/tabStatsMessages';
import { respondAsync } from '@/lib/messaging/respondAsync';
import { APP_SYNC_MESSAGE, createCheckGate, type AppSyncRequest } from '@/lib/messaging/appSync';
import type { ContentScriptContext } from 'wxt/utils/content-script-context';

import {
  applyAction,
  clearAllBadges,
  ensureBadgeLayer,
  destroyBadgeLayer,
  clearAllActions,
  clearOverlayState,
  coverWhileProcessing,
  revealAfterProcessing,
  getPageStats,
  setAction,
  setVerifyTransport,
  updateSettings,
  markBadgesProcessing,
  showBadgeError,
  showCloserResult,
  updateBadges,
  type OverlaySettings,
} from '@/lib/overlay';

import { settings, type Settings } from '@/lib/settings';
import { isSkipped } from '@/lib/settings/skippedSites';
import { isSessionTokens, isSignedIn } from '@/lib/auth/session';
import { relaySession, requestEndSession } from '@/lib/messaging/sessionMessages';
import { t } from '@/lib/i18n';
import { websiteOrigin } from '@/lib/website/urls';

/** Max images classified in parallel (bounds concurrent fetch/metadata/C2PA work). */
const CLASSIFY_CONCURRENCY = 4;
/**
 * Skip images smaller than this (larger side, CSS pixels): icons, bullets, spacers, and tracking
 * pixels are too small for a viewer to perceive AI/violent/explicit content and waste analysis.
 */
const MIN_IMAGE_SIZE_PX = 64;
/**
 * Give up on a single image's classification after this long and mark it failed. The local model
 * runs single-threaded WASM (no SharedArrayBuffer in the offscreen context) and inferences are
 * serialized through one session, so this budget must cover queued heavy inference, not just metadata.
 */
const CLASSIFY_TIMEOUT_MS = 40_000;

/**
 * Styles for the `<elhio-menu>` shadow host itself.
 *
 * WXT mounts the host into `<body>` and, with `position: 'inline'`, applies no styles of its own.
 * Its reset (`:host{all:initial !important}`) computes `display: inline`, which leaves an inline box
 * wrapping a UA-block `<html>`: that adds a line box to the page's body and becomes a stray item on
 * a flex or grid body. Because the reset is `!important`, styles set from JavaScript cannot win —
 * this has to go through the `css` option, which WXT appends after the reset in the same stylesheet.
 *
 * `position: fixed` is the load-bearing declaration: it takes the host out of flow entirely, so it
 * is never a flex or grid item and never generates a line box. The `transform`/`filter`/`contain`/
 * `will-change` resets are not cosmetic — any of them would make the host a containing block for the
 * `position: fixed` badge layer inside it, collapsing its `inset: 0` to a zero-sized box.
 */
const MENU_HOST_STYLES = `
  :host {
    position: fixed !important;
    top: 0 !important;
    left: 0 !important;
    width: 0 !important;
    height: 0 !important;
    margin: 0 !important;
    padding: 0 !important;
    border: 0 !important;
    display: block !important;
    overflow: visible !important;
    float: none !important;
    z-index: 2147483647 !important;
    transform: none !important;
    filter: none !important;
    contain: none !important;
    will-change: auto !important;
  }
  @media print { :host { display: none !important; } }
`;

async function processCandidates(candidates: ImageCandidate[]): Promise<void> {
  const currentSettings = await settings.getValue();
  // Keyed by URL because that is how a classification result comes back, but the value is every
  // element showing that URL, so all copies of a repeated image are badged from one classification.
  const elementsBySrc = new Map(candidates.map((candidate) => [candidate.src, candidate.elements]));

  markBadgesProcessing(candidates, elementsBySrc);

  // With a blur/hide action, cover images up front so unclassified content isn't shown before it's
  // known to be safe; each one is revealed (or kept covered if flagged) once its result arrives.
  for (const candidate of candidates) {
    for (const element of candidate.elements) coverWhileProcessing(element);
  }

  // Classify each image independently so every badge updates as soon as its own result
  // arrives, and one slow/failed image never blocks or fails the others.
  await runWithConcurrency(candidates, CLASSIFY_CONCURRENCY, (candidate) =>
    classifyCandidate(candidate, currentSettings, elementsBySrc)
  );
}

/**
 * MV2 targets (Firefox + Safari) deliver the classification result by pushing a
 * `CLASSIFY_RESULT_MESSAGE` from the background (`tabs.sendMessage`) rather than as a
 * `runtime.sendMessage` response, which they don't reliably return to a content-script sender.
 * These resolve the awaiting request by id.
 */
const pendingClassifications = new Map<string, (response: ClassifyImageResponse) => void>();
if (import.meta.env.MANIFEST_VERSION === 2) {
  browser.runtime.onMessage.addListener((message, sender) => {
    // The result is pushed by our background page, which has no `sender.tab`. Reject anything that
    // carries a tab (i.e. came from another content-script frame) so a page can't inject fake
    // results by guessing a requestId.
    if (sender.tab) return;
    if (!isClassifyResultPush(message)) return;
    const resolve = pendingClassifications.get(message.requestId);
    if (resolve) {
      pendingClassifications.delete(message.requestId);
      resolve({ results: message.results });
    }
  });
}

/** Sends a classification request and resolves with its result, per-browser transport. */
function requestClassification(request: ClassifyImageRequest): Promise<ClassifyImageResponse> {
  if (import.meta.env.MANIFEST_VERSION === 2) {
    // Fire the request and wait for the background to push the result back by id.
    const result = new Promise<ClassifyImageResponse>((resolve) => {
      pendingClassifications.set(request.requestId, resolve);
    });
    void browser.runtime.sendMessage(request);
    return result;
  }
  // Chrome: the background returns the result as the message response.
  return browser.runtime.sendMessage(request) as Promise<ClassifyImageResponse>;
}

async function classifyCandidate(
  candidate: ImageCandidate,
  currentSettings: Settings,
  elementsBySrc: ReadonlyMap<string, readonly HTMLImageElement[]>
): Promise<void> {
  const elements = elementsBySrc.get(candidate.src) ?? [];
  const request: ClassifyImageRequest = {
    type: CLASSIFY_IMAGE_MESSAGE,
    requestId: crypto.randomUUID(),
    candidates: [toSerializableCandidate(candidate)],
    targets: currentSettings.targets,
    useDetectorLocalModel: currentSettings.useDetectorLocalModel
  };

  try {
    const response = await withTimeout(requestClassification(request), CLASSIFY_TIMEOUT_MS);

    const result = response?.results?.[0];
    if (!result) {
      for (const element of elements) showBadgeError(candidate.src, element, t('badge_error_analyze'));
      return;
    }

    // updateBadges handles a per-image error result (gray ring) itself; the menu decides
    // whether to offer "Look closer" from the settings snapshot pushed to the store.
    updateBadges([result], elementsBySrc);
    applyAction([result], elementsBySrc);
  } catch (error) {
    const timedOut = error instanceof Error && error.message === 'timeout';
    const message = timedOut ? t('badge_error_timeout') : t('badge_error_analyze');
    for (const element of elements) showBadgeError(candidate.src, element, message);
  } finally {
    // Drop the pending entry (no-op on Chrome / already-resolved requests).
    pendingClassifications.delete(request.requestId);
    // A closer result from before, for another copy of this image, keeps the last word
    showCloserResult(candidate.src);
    // Reveal the image unless it was flagged (applyAction ran above); no-op for the 'mark' action
    // and for images that were never covered. Runs on success, empty, and error/timeout paths.
    for (const element of elements) revealAfterProcessing(element);
  }
}

/** Projects the full settings object down to what the menu store needs. */
function toOverlaySettings(state: Settings): OverlaySettings {
  return {
    targets: state.targets,
    signedIn: isSignedIn(state),
    verificatorSpace: state.verificatorSpace,
    detectionAction: state.detectionAction,
  };
}

/** Rejects with `Error('timeout')` if `promise` doesn't settle within `ms`. */
function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timeout')), ms);
    promise.then(
      (value) => { clearTimeout(timer); resolve(value); },
      (err) => { clearTimeout(timer); reject(err); }
    );
  });
}

/** Runs `worker` over `items` with at most `limit` executing at any one time. */
async function runWithConcurrency<T>(
  items: readonly T[],
  limit: number,
  worker: (item: T) => Promise<void>
): Promise<void> {
  let cursor = 0;
  const runners = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (cursor < items.length) {
      await worker(items[cursor++]!);
    }
  });
  await Promise.all(runners);
}

async function verifyWithExternalApi(src: string): Promise<VerifyImageResponse> {
  const request: VerifyImageRequest = { type: VERIFY_IMAGE_MESSAGE, src };
  // The background runs the full prediction lifecycle; it must not be retried (that would
  // create duplicate predictions), so this is a plain one-shot message, not a react-query.
  return (await browser.runtime.sendMessage(request)) as VerifyImageResponse;
}

/**
 * Decides whether a `postMessage` really came from the main website.
 *
 * Validates the message's own origin, not just the page's hostname, so an unrelated same-window
 * context can't pose as the site and hand us a token — or sign the user out. Only the website itself
 * counts: its subdomains (other environments, hosted third-party pages) and other ports don't.
 */
function isWebsiteOrigin(origin: string): boolean {
  return origin === websiteOrigin();
}

/**
 * Handles the website's auth signals: `EXT_AUTH_SUCCESS` after a login, which is relayed to
 * whichever extension page is waiting for the token, and `EXT_AUTH_LOGOUT` when the user signs out
 * or deletes their account, which is acted on here.
 *
 * This MUST be registered before `main` awaits anything. The script runs at `document_start` and
 * `postMessage` is not buffered, so a message posted while we're still waiting — and mounting the
 * menu waits for both its CSS and `<body>` — is dropped with no trace. That window is
 * invisible during a fresh login, where the user spends seconds typing credentials, but it reliably
 * swallows the handoff from an already-authenticated site, which posts the instant the page loads.
 */
function watchForAuthHandoff(): void {
  window.addEventListener('message', (event) => {
    if (event.source !== window) return;
    if (!isWebsiteOrigin(event.origin)) return;

    // Only a whole session is taken: an access token alone would sign the user out within minutes
    if (event.data?.type === 'EXT_AUTH_SUCCESS' && isSessionTokens(event.data)) {
      relaySession(event.data);
      return;
    }

    if (event.data?.type === 'EXT_AUTH_LOGOUT') {
      requestEndSession();
    }
  });
}

/**
 * Answers the popup's request for this page's scan counts.
 *
 * Only the top frame replies, so the numbers reflect the main page and stay deterministic when the
 * popup's `tabs.sendMessage` fans out to every frame. Answers through `respondAsync`, because older
 * Chrome versions ignore a returned promise.
 */
function watchForTabStats(): void {
  if (window.top !== window) return;
  browser.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (!isGetTabStatsRequest(message)) return;
    return respondAsync(Promise.resolve(getPageStats()), sendResponse);
  });
}

/**
 * Asks the background to take the container app's changes when they could matter (Safari only).
 *
 * The app can't message the extension on iOS, so the extension asks: when this page opens, when the user comes back to
 * it (a tab switch or a return to Safari, which also brings the window into focus on the Mac), and
 * when it is restored from the back/forward cache. It asks even while the extension is switched off:
 * that is how switching it back on in the app reaches an open page. The background answers most asks with
 * one small message to the app and merges asks that come together.
 */
function watchForAppChanges(ctx: ContentScriptContext): void {
  if (window.top !== window) return;

  const gate = createCheckGate(1000);
  const ask = () => {
    if (!gate.tryPass()) return;
    browser.runtime.sendMessage({ type: APP_SYNC_MESSAGE } satisfies AppSyncRequest).catch(() => {
      // The extension was reloaded or updated under this page; its next page asks again.
    });
  };

  ask();
  ctx.addEventListener(document, 'visibilitychange', () => {
    if (document.visibilityState === 'visible') ask();
  });
  ctx.addEventListener(window, 'focus', ask);
  ctx.addEventListener(window, 'pageshow', (event) => {
    if (event.persisted) ask();
  });
}

/**
 * Resolves once `document.body` exists.
 *
 * WXT's `mountUi` throws outright when its anchor is missing rather than waiting for it, and this
 * script runs at `document_start`. `createShadowRootUi` awaits only the entrypoint CSS fetch, so on
 * a page with a slow `<head>` that await can settle before the parser has reached `<body>` — and the
 * throw then kills the rest of `main`: no menu, no badge layer, no image scanning at all. Reproduced
 * on tagesschau.de, where the extension silently did nothing.
 */
function bodyReady(): Promise<void> {
  if (document.body) return Promise.resolve();

  return new Promise((resolve) => {
    const observer = new MutationObserver(() => {
      if (!document.body) return;
      observer.disconnect();
      resolve();
    });
    observer.observe(document.documentElement, { childList: true });
  });
}

export default defineContentScript({
  matches: ['*://*/*'],
  runAt: 'document_start',
  cssInjectionMode: 'ui',
  async main(ctx) {
    // Before any `await` — see the note on the function.
    watchForAuthHandoff();
    watchForTabStats();
    if (window.top === window) reportColorScheme();

    if (import.meta.env.SAFARI) watchForAppChanges(ctx);

    const menuUi = await createShadowRootUi(ctx, {
      name: 'elhio-menu',
      // Closed, so the website can neither read the menu nor press its buttons. The end-to-end tests
      // need to reach into it, and build with `VITE_OPEN_SHADOW_ROOT`.
      mode: import.meta.env.VITE_OPEN_SHADOW_ROOT === 'true' ? 'open' : 'closed',
      position: 'inline',
      anchor: 'body',
      css: MENU_HOST_STYLES,
      onMount: (container) => {
        const root = ReactDOM.createRoot(container);
        root.render(createElement(BadgeMenu));
        return root;
      },
      onRemove: (root) => root?.unmount()
    });
    await bodyReady();
    menuUi.mount();

    // Badge rings render in a viewport-fixed layer inside this same shadow root, so they never
    // touch the page's element tree. It is a sibling of WXT's inner <html>, keeping it clear of the
    // React root that owns `container`, and one z-index below the menu that shares the tree.
    ensureBadgeLayer(menuUi.shadow);
    ctx.onInvalidated(destroyBadgeLayer);

    let stopWatching: (() => void) | undefined;

    function start(): void {
      if (stopWatching) return; // already running

      stopWatching = watchPageImages({
        filters: [byHttpSource(), bySupportedFormat(), byMinRenderedSize(MIN_IMAGE_SIZE_PX)],
        onNewCandidates: (candidates: ImageCandidate[]) => {
          void processCandidates(candidates);
        }
      });
    }

    function stop(): void {
      stopWatching?.();
      stopWatching = undefined;
      clearAllBadges();
      clearAllActions();
      clearOverlayState();
    }

    const shouldRun = (state: Settings) => {
      return (
        state.hasCompletedSetup &&
        state.isActive !== false &&
        !isSkipped(location.hostname, state.exceptionSites)
      );
    };

    let currentSettings = await settings.getValue();

    // The menu runs verification directly through the background; give the store the transport.
    setVerifyTransport(verifyWithExternalApi);
    updateSettings(toOverlaySettings(currentSettings));
    setAction(currentSettings.detectionAction);

    if (shouldRun(currentSettings)) {
      start();
    }

    settings.watch((newSettings) => {
      if (!newSettings) return;

      updateSettings(toOverlaySettings(newSettings));

      const wasRunning = shouldRun(currentSettings);
      const nowRunning = shouldRun(newSettings);

      if (wasRunning && !nowRunning) {
        stop();
      } else if (!wasRunning && nowRunning) {
        start();
      }

      if (currentSettings.detectionAction !== newSettings.detectionAction) {
        setAction(newSettings.detectionAction);
      }

      currentSettings = newSettings;
    });
  },
});