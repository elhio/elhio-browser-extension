import { ensureOffscreenDocument } from '@/lib/offscreen/ensureOffscreenDocument';
import {
  isClassifyImageRequest,
  CLASSIFY_IMAGE_OFFSCREEN_MESSAGE,
  CLASSIFY_RESULT_MESSAGE,
  type OffscreenClassifyImageRequest,
  type ClassifyImageResponse,
  type ClassifyImageResult,
  type ClassifyResultPush
} from '@/lib/messaging/classifyMessages';
import {
  isVerifyImageRequest,
  type VerifyImageData,
  type VerifyImageResponse
} from '@/lib/messaging/verifyMessages';
import { isOpenTabRequest } from '@/lib/messaging/openTab';
import { isColorSchemeReport } from '@/lib/messaging/colorSchemeMessages';
import { restoreToolbarIcon, showToolbarIcon } from '@/lib/toolbar/toolbarIcon';
import { createCheckGate, isAppSyncRequest } from '@/lib/messaging/appSync';
import {
  isStoreHandoverRequest,
  type StoreHandoverResponse
} from '@/lib/messaging/storeHandover';
import { respondAsync } from '@/lib/messaging/respondAsync';
import { isAppTokenRequest } from '@/lib/messaging/appToken';
import { answerAppTokenRequest, markBackgroundContext } from '@/lib/native/appSession';
import { isSubmitReactionRequest, type SubmitReactionResponse } from '@/lib/messaging/reactionMessages';
import { isCreateShareRequest, type CreateShareResponse } from '@/lib/messaging/shareMessages';
import { settings } from '@/lib/settings';
import { endSession, getUserId, startSession } from '@/lib/auth/session';
import { websiteOrigin } from '@/lib/website/urls';
import { isEndSessionRequest, isTokenReceived } from '@/lib/messaging/sessionMessages';
import {
  getSpaceTargetMeta,
  runImageVerification,
  createReaction,
  createPredictionShare,
  type SpaceTargetMeta
} from '@/lib/api';
import { fetchWithTimeout } from '@/lib/net/fetchWithTimeout';
import { categoryForTargetName } from '@/lib/verification/eligibility';
import {
  VerificationError,
  describeReactionError,
  describeShareError,
  describeVerifyError
} from '@/lib/verification/errors';
import { t } from '@/lib/i18n';

/** How long to wait for the source image download during verification. */
const VERIFY_IMAGE_FETCH_TIMEOUT_MS = 10_000;

/** Only navigate to real web pages or our own extension pages — never javascript:/data:/file: URLs. */
function isSafeTabUrl(url: string): boolean {
  try {
    const { protocol } = new URL(url);
    return (
      protocol === 'https:' ||
      protocol === 'http:' ||
      url.startsWith(browser.runtime.getURL('/'))
    );
  } catch {
    return false;
  }
}

/** Deduplicates concurrent calls within one background page load */
let openingSetup: Promise<void> | undefined;

/**
 * Opens the onboarding wizard, but only ever once — matching the other browsers, where closing the
 * wizard doesn't bring it back.
 */
function openSetupOnce(): Promise<void> {
  openingSetup ??= (async () => {
    const current = await settings.getValue();
    if (current.hasCompletedSetup || current.hasPromptedSetup) return;

    // Chrome loads an extension's texts on their first use, and keeps an empty set when that is in a
    // page closed before it has finished loading: every page then stays without text until the browser
    // restarts. Someone closing the setup tab at once does just that, so the first use happens here.
    t('popover_title');

    // Mark it prompted only once the tab actually exists. If `tabs.create` rejects, nothing was
    // opened, so the next background start should try again rather than silently swallow the user's
    // one shot at onboarding. A create that succeeds can't loop, so there's no tab-spam risk here.
    await browser.tabs.create({ url: browser.runtime.getURL('/setup.html') });
    // Re-read instead of reusing `current`: opening the tab above is slow, and another context may
    // have written settings meanwhile (e.g. the user finishing setup in the tab, or E2E seeding).
    // Merging over the latest value flips only `hasPromptedSetup` and avoids clobbering fields like
    // `hasCompletedSetup` back to their pre-open snapshot.
    const latest = await settings.getValue();
    await settings.setValue({ ...latest, hasPromptedSetup: true });
  })().catch((error) => {
    console.warn('[Elhio] Could not open the setup wizard:', error);
  });

  return openingSetup;
}

/** Coalesces overlapping reports; see {@link runReport}. */
let reportInFlight: Promise<void> | undefined;
/** A report was asked for while one was on its way, so one more runs after it. */
let reportAgain = false;

/** How often a page or the popup may make us check the container app for changes. */
const APP_CHECK_INTERVAL_MS = 1000;
/** Merges the checks of one moment: a return to Safari fires focus and visibility together. */
const appCheckGate = createCheckGate(APP_CHECK_INTERVAL_MS);
/** The check on its way, which a second ask joins. */
let appCheckInFlight: Promise<void> | undefined;

/**
 * Takes the container app's changes at once (Safari only).
 *
 * A page opening, the user returning to Safari or a tab, and the popup opening all ask here. One
 * small message tells whether the app changed anything since our last report; only then does the full
 * report run and carry the change over. A report on its way already carries everything, so an ask
 * during one just waits for it.
 */
function checkWithApp(): Promise<void> {
  if (reportInFlight) return reportInFlight;
  if (appCheckInFlight) return appCheckInFlight;
  if (!appCheckGate.tryPass()) return Promise.resolve();

  appCheckInFlight = (async () => {
    const { checkAppForChanges } = await import('@/lib/native/appSync');
    if (await checkAppForChanges()) await runReport();
  })().finally(() => {
    appCheckInFlight = undefined;
  });
  return appCheckInFlight;
}

/**
 * Reports to the container app and carries out whatever command comes back (Safari only).
 *
 * One at a time: the native handler drains a queued command destructively, so of two reports running
 * together only one would get it.
 */
function runReport(): Promise<void> {
  // A report answers everything a cheap check would ask.
  appCheckGate.mark();
  // The settings may have changed after this report read them (taking the app's settings writes them),
  // so the app hears about it in one more report rather than at the next unrelated one.
  if (reportInFlight) reportAgain = true;

  reportInFlight ??= (async () => {
    const { reportStateToApp, appCommandUrl } = await import('@/lib/native/reportState');
    const command = await reportStateToApp();

    if (command) await browser.tabs.create({ url: appCommandUrl(command) });
  })().finally(() => {
    reportInFlight = undefined;
    if (reportAgain) {
      reportAgain = false;
      void runReport();
    }
  });

  return reportInFlight;
}

/** Downloads the image to check, naming the website's refusal as such. */
async function downloadImage(src: string): Promise<Blob> {
  try {
    const response = await fetchWithTimeout(src, VERIFY_IMAGE_FETCH_TIMEOUT_MS);
    if (!response.ok) throw new Error(`Failed to fetch image: HTTP ${response.status}`);
    return await response.blob();
  } catch (error) {
    throw new VerificationError('image', { cause: error });
  }
}

/**
 * Whether a message comes from the website's own page, where the content script relays log-in and
 * log-out. Every other page is refused, so that no other website can hand over a session or end one.
 *
 * @param sender - The message's sender
 */
function isFromWebsite(sender: Browser.runtime.MessageSender): boolean {
  if (!sender.url) return false;
  try {
    return new URL(sender.url).origin === websiteOrigin();
  } catch {
    return false;
  }
}

export default defineBackground({
  persistent: { safari: false },
  main() {
    browser.runtime.onInstalled.addListener((details) => {
      if (details.reason === 'install' && !import.meta.env.SAFARI) void openSetupOnce();
    });

    // Firefox switches the icon by itself (`theme_icons`). Listening for the browser's start is what
    // starts this background then; otherwise the icon would wait for the first page's report.
    if (!import.meta.env.FIREFOX) {
      void restoreToolbarIcon();
      browser.runtime.onStartup.addListener(() => void restoreToolbarIcon());
    }

    if (import.meta.env.SAFARI) {
      // Setup happens in the container app on Safari, so no setup tab opens here; the popup and
      // `setup.html` send people to the app.
      markBackgroundContext();

      void runReport();
      settings.watch(() => void runReport());

      // Push a fresh report the instant the user grants or revokes website access in Safari, rather
      // than making the container app poll or wait for the extension's next run. The app reads the
      // App Group when it returns to the foreground, so by then it already sees the change — its
      // permissions step can flip to "Continue" without the user first having to load a page.
      // Registered at top level so Safari wakes this (non-persistent) background to deliver them.
      browser.permissions.onAdded.addListener(() => void runReport());
      browser.permissions.onRemoved.addListener(() => void runReport());
    }

    browser.runtime.onMessage.addListener((message, sender, sendResponse) => {
      // Defense-in-depth: only act on messages from our own extension contexts (content scripts,
      // popup, options, offscreen). Web pages can't reach here anyway (no externally_connectable),
      // but rejecting any foreign sender keeps that guarantee explicit.
      if (sender.id !== browser.runtime.id) return undefined;

      // PATH 0: a page or the popup asks whether the container app changed something (Safari only).
      // Returning the promise keeps the non-persistent page alive until the change is taken.
      if (import.meta.env.SAFARI && isAppSyncRequest(message)) {
        return checkWithApp().then(() => undefined);
      }

      // PATH 0.5: a page says whether the system is light or dark, for the toolbar icon. Answered through
      // `respondAsync`, which keeps a non-persistent background alive until the icon is set.
      if (!import.meta.env.FIREFOX && isColorSchemeReport(message)) {
        return respondAsync(showToolbarIcon(message.scheme), sendResponse);
      }

      // PATH 1: classification
      if (isClassifyImageRequest(message)) {
        const errorResults = (reason: unknown): ClassifyImageResult[] =>
          message.candidates.map((c) => ({ status: 'error', src: c.src, error: String(reason) }));

        if (import.meta.env.MANIFEST_VERSION === 2) {
          // MV2 targets (Firefox + Safari) have no offscreen API. The background page (which has a
          // DOM) hosts the offscreen page in an iframe and drives it over window.postMessage — and it
          // can't return a runtime response to a content-script sender, so the result is PUSHED back
          // to the sender's frame via tabs.sendMessage. Keeping the work in that ESM iframe also
          // avoids pulling transformers.js into the IIFE-bundled background.
          const tabId = sender.tab?.id;
          const frameId = sender.frameId;
          const work = (async (): Promise<ClassifyImageResult[]> => {
            try {
              const { classifyViaOffscreenIframe } = await import('@/lib/offscreen/offscreenClient');
              return await classifyViaOffscreenIframe(
                message.candidates,
                message.targets,
                message.useDetectorLocalModel
              );
            } catch (error) {
              return errorResults(error);
            }
          })();

          void work.then((results) => {
            if (tabId == null) return;
            const push: ClassifyResultPush = {
              type: CLASSIFY_RESULT_MESSAGE,
              requestId: message.requestId,
              results
            };
            void browser.tabs
              .sendMessage(tabId, push, frameId != null ? { frameId } : undefined)
              .catch(() => {});
          });

          if (import.meta.env.SAFARI) {
            // Safari's background page is non-persistent (see `persistent` above)
            return work.then(() => undefined);
          }
          return undefined;
        }

        // Chrome (MV3): the DOM-less service worker offloads the work to an offscreen document and
        // returns the result as the message response (which keeps the worker alive until it settles).
        const work = (async (): Promise<ClassifyImageResponse> => {
          try {
            await ensureOffscreenDocument();

            const request: OffscreenClassifyImageRequest = {
              type: CLASSIFY_IMAGE_OFFSCREEN_MESSAGE,
              candidates: message.candidates,
              targets: message.targets,
              useDetectorLocalModel: message.useDetectorLocalModel
            };

            return (await browser.runtime.sendMessage(request)) as ClassifyImageResponse;
          } catch (error) {
            return { results: errorResults(error) };
          }
        })();
        return respondAsync(work, sendResponse);
      }

      // PATH 2: external verification — full prediction lifecycle
      if (isVerifyImageRequest(message)) {
        const work = (async (): Promise<VerifyImageResponse> => {
          try {
            const { refreshToken, verificatorSpace } = await settings.getValue();
            if (!refreshToken) return { success: false, error: t('verify_error_not_signed_in') };
            if (!verificatorSpace) {
              return { success: false, error: t('verify_error_no_space'), remedy: 'spaces' };
            }

            const userId = await getUserId();

            const blob = await downloadImage(message.src);

            const result = await runImageVerification({
              spaceId: verificatorSpace,
              userId,
              blob
            });

            // The space's (cached) target list has the answers feedback offers for a wrong result, and
            // places a score whose target name isn't known. A result without it still stands.
            const targetMeta: Record<string, SpaceTargetMeta> =
              await getSpaceTargetMeta(verificatorSpace).catch(() => ({}));

            const data: VerifyImageData = {
              predictionId: result.predictionId,
              results: result.scores.map(({ target, score, label, description }) => ({
                targetId: target.id,
                category: categoryForTargetName(target.name) ?? targetMeta[target.id]?.category ?? null,
                reactions: targetMeta[target.id]?.reactions ?? {},
                label,
                score,
                description: description ?? undefined
              }))
            };

            return { success: true, data };
          } catch (error) {
            console.warn('[Elhio] Closer check failed:', error);
            return { success: false, ...describeVerifyError(error) };
          }
        })();
        return respondAsync(work, sendResponse);
      }

      // PATH 3: open a URL in a new tab (menu "Log in", "Choose a space", "Buy tokens")
      if (isOpenTabRequest(message)) {
        // Only ever open web pages or our own extension pages — never javascript:/data:/file: etc.
        if (isSafeTabUrl(message.url)) {
          void browser.tabs.create({ url: message.url });
        } else {
          console.warn('[Elhio] Blocked OPEN_TAB for unsafe URL:', message.url);
        }
        return undefined;
      }

      // PATH 3.1: a page or the popup needs a token of the container app's session (Safari only); only
      // the background may ask the native part.
      if (import.meta.env.SAFARI && isAppTokenRequest(message)) {
        return respondAsync(answerAppTokenRequest(message), sendResponse);
      }

      // PATH 3.2: the settings page is about to open the container app's token store (Safari only).
      // The credentials have to be parked before the app launches, and only the background may talk
      // to the native handler, so the page asks us and waits for the answer.
      if (import.meta.env.SAFARI && isStoreHandoverRequest(message)) {
        const work = (async (): Promise<StoreHandoverResponse> => {
          const { handOverSessionToApp } = await import('@/lib/native/openStore');
          return { success: await handOverSessionToApp() };
        })();
        return respondAsync(work, sendResponse);
      }

      // PATH 3.5: the website handed over a session after a login. Stored here rather than in an
      // extension page because the sign-in can start from the in-page badge menu — PATH 3 above
      // opens the tab and then no extension page is open to hear the result. Only the website itself
      // may hand one over.
      if (isTokenReceived(message)) {
        if (!isFromWebsite(sender)) return undefined;
        const tabId = sender.tab?.id;
        const work = (async () => {
          // Merged over the current value: this must not disturb `hasCompletedSetup`, `targets` or
          // any other preference.
          await startSession(message);
          // The website deliberately waits ~500ms after posting for us to do this.
          if (tabId != null) await browser.tabs.remove(tabId).catch(() => {});
        })();
        // Returning the promise keeps the non-persistent MV2 background (Firefox/Safari) alive
        // until the write lands, rather than being unloaded mid-store.
        return work.then(() => undefined);
      }

      // PATH 3.6: the website signed out, relayed by the content script. Ended here, where the API
      // can be called with the extension's own origin, rather than in the page.
      if (isEndSessionRequest(message)) {
        if (!isFromWebsite(sender)) return undefined;
        return endSession().then(() => undefined);
      }

      // PATH 4: submit a feedback reaction
      if (isSubmitReactionRequest(message)) {
        const work = (async (): Promise<SubmitReactionResponse> => {
          try {
            await createReaction({
              predictionId: message.predictionId,
              targetId: message.targetId,
              isPositive: message.isPositive,
              keyValue: message.keyValue,
              description: message.description
            });
            return { success: true };
          } catch (error) {
            console.warn('[Elhio] Failed to submit reaction:', error);
            return { success: false, ...describeReactionError(error) };
          }
        })();
        return respondAsync(work, sendResponse);
      }

      // PATH 5: create a shareable result link
      if (isCreateShareRequest(message)) {
        const work = (async (): Promise<CreateShareResponse> => {
          try {
            const share = await createPredictionShare({
              predictionId: message.predictionId,
              targetId: message.targetId,
              expiresIn: message.expiresIn
            });
            return { success: true, shareUrl: share.share_url };
          } catch (error) {
            console.warn('[Elhio] Failed to create a share link:', error);
            return { success: false, error: describeShareError(error) };
          }
        })();
        return respondAsync(work, sendResponse);
      }

      return undefined;
    });
  },
});