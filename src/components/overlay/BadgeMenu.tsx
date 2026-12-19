import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { browser } from 'wxt/browser';

import { t, type MessageKey } from '@/lib/i18n';
import type { DetectionCategory } from '@/lib/detection';
import { closeMenu, recordFeedback, recordShare, type OverlayEntry } from '@/lib/overlay/store';
import { resolveTargetView } from '@/lib/overlay/targetView';
import { openTab } from '@/lib/messaging/openTab';
import { submitReaction, type SubmitReactionResponse } from '@/lib/messaging/reactionMessages';
import type { VerifyRemedy } from '@/lib/verification/errors';
import { useMenuSnapshot } from './useMenuSnapshot';
import { TargetTabs } from './TargetTabs';
import { TAB_LABEL_KEYS } from './targetLabels';
import { TargetPanel } from './TargetPanel';
import { MenuFooter } from './MenuFooter';
import { FeedbackForm } from './FeedbackForm';
import { isFeedbackSettled, type FeedbackStatus } from './feedbackStatus';
import { ShareForm } from './ShareForm';

const CATEGORY_ORDER: DetectionCategory[] = ['aiGenerated', 'violent', 'explicit'];
const MENU_WIDTH = 320;
/** Keep the menu open while the pointer is within this many px of it. */
const PROXIMITY_PX = 48;
const CLOSE_GRACE_MS = 300;

type MenuMode = 'result' | 'feedback' | 'share';

/** The button next to an error, named after what the settings card it opens (by its id) is for. */
const REMEDY_LABEL_KEYS: Record<VerifyRemedy, MessageKey> = {
  account: 'settings_account_buy_tokens',
  spaces: 'menu_action_choose_space',
};

interface FeedbackContext {
  src: string;
  isPositive: boolean;
  targetId: string;
  targetLabel: string;
  reactions: Record<number, string>;
  predictionId: string;
}

interface ShareContext {
  src: string;
  targetId: string;
  predictionId: string;
}

/** Sends feedback and remembers it, so that the menu doesn't offer it again. */
async function sendReaction(
  ctx: FeedbackContext,
  keyValue: number | null,
  description: string | null
): Promise<SubmitReactionResponse> {
  const response = await submitReaction({
    predictionId: ctx.predictionId,
    targetId: ctx.targetId,
    isPositive: ctx.isPositive,
    keyValue,
    description,
  });
  if (response.success) recordFeedback(ctx.src, ctx.targetId, ctx.isPositive);
  else if (response.alreadyGiven) recordFeedback(ctx.src, ctx.targetId, null);
  return response;
}

/**
 * On open, default to the highest-scoring target that crossed its threshold (the one that
 * turned the badge red); if none did, fall back to the first tab.
 */
function pickDefaultTab(tabs: DetectionCategory[], entry: OverlayEntry | null): DetectionCategory {
  let best: { category: DetectionCategory; score: number } | null = null;
  for (const category of tabs) {
    const view = resolveTargetView(category, entry);
    if (view.isAlert && (!best || view.score > best.score)) {
      best = { category, score: view.score };
    }
  }
  return best?.category ?? tabs[0] ?? 'aiGenerated';
}

/** The single shared badge menu — renders for whichever image's ring was last clicked. */
export function BadgeMenu() {
  const { openTarget, entry, settings } = useMenuSnapshot();
  const menuRef = useRef<HTMLDivElement>(null);
  const reactedRef = useRef(false);
  const sendingFor = useRef<FeedbackContext | null>(null);
  const [active, setActive] = useState<DetectionCategory>('aiGenerated');
  const [prevSrc, setPrevSrc] = useState<string | null>(null);
  const [pos, setPos] = useState({ top: 0, left: 0 });
  const [mode, setMode] = useState<MenuMode>('result');
  const [feedbackCtx, setFeedbackCtx] = useState<FeedbackContext | null>(null);
  const [feedback, setFeedback] = useState<FeedbackStatus>({ state: 'editing' });
  const [shareCtx, setShareCtx] = useState<ShareContext | null>(null);

  const tabs = CATEGORY_ORDER.filter((category) => settings.targets[category]);
  const src = openTarget?.src ?? null;
  const verifying = entry?.verify.state === 'pending';

  // On open (new image), jump to the tripped tab and reset any in-progress mode.
  if (src !== prevSrc) {
    setPrevSrc(src);
    setActive(pickDefaultTab(tabs, entry));
    setMode('result');
    setFeedbackCtx(null);
    setFeedback({ state: 'editing' });
    setShareCtx(null);
  }

  const activeTab = tabs.includes(active) ? active : (tabs[0] ?? 'aiGenerated');
  const verifyData = entry?.verify.state === 'done' ? entry.verify.data : undefined;
  const activeItem = verifyData?.results.find((item) => item.category === activeTab);
  const remedy = entry?.verify.state === 'error' ? entry.verify.remedy : undefined;
  const canFeedback = Boolean(verifyData && activeItem);
  // A form being filled in keeps the menu open; the confirmation after it doesn't.
  const locked = verifying || (mode !== 'result' && !isFeedbackSettled(feedback));

  const startFeedback = (isPositive: boolean) => {
    if (!verifyData || !activeItem || !src) return;
    reactedRef.current = false;
    setFeedback({ state: 'editing' });
    setFeedbackCtx({
      src,
      isPositive,
      targetId: activeItem.targetId,
      targetLabel: t(TAB_LABEL_KEYS[activeTab]),
      reactions: activeItem.reactions ?? {},
      predictionId: verifyData.predictionId,
    });
    setMode('feedback');
  };

  const startShare = () => {
    if (!verifyData || !activeItem || !src) return;
    setFeedback({ state: 'editing' });
    setShareCtx({ src, targetId: activeItem.targetId, predictionId: verifyData.predictionId });
    setMode('share');
  };

  const handleSendFeedback = async (keyValue: number | null, description: string | null) => {
    const ctx = feedbackCtx;
    if (!ctx || feedback.state === 'sending') return;
    reactedRef.current = true;
    sendingFor.current = ctx;
    setFeedback({ state: 'sending' });

    const response = await sendReaction(ctx, keyValue, description);
    // The menu may have been closed, or opened for another result, while the answer was on its way
    if (sendingFor.current !== ctx) return;
    setFeedback(
      response.success
        ? { state: 'sent', mediaKept: response.mediaKept }
        : { state: 'failed', error: response.error, alreadyGiven: response.alreadyGiven }
    );
  };

  // The thumb is the answer, so it counts even when the form is closed without one, as on the
  // website (fires on leaving feedback mode / menu close).
  useEffect(() => {
    if (mode !== 'feedback' || !feedbackCtx) return;
    const ctx = feedbackCtx;
    return () => {
      sendingFor.current = null;
      if (!reactedRef.current) {
        reactedRef.current = true;
        void sendReaction(ctx, null, null);
      }
    };
  }, [mode, feedbackCtx]);

  // Anchor to the top-right of the image's *visible* box
  useLayoutEffect(() => {
    const anchor = openTarget?.anchor;
    if (!anchor) return;

    const height = menuRef.current?.offsetHeight ?? 240;
    const left = Math.max(8, Math.min(anchor.right - MENU_WIDTH, window.innerWidth - MENU_WIDTH - 8));
    let top = anchor.top + 32;
    if (top + height > window.innerHeight - 8) top = Math.max(8, window.innerHeight - height - 8);
    setPos({ top, left });
  }, [openTarget?.anchor]);

  // Proximity auto-close (suspended while verifying or in a form) + Escape.
  useEffect(() => {
    if (!openTarget) return;

    let timer: ReturnType<typeof setTimeout> | undefined;
    const clearTimer = () => {
      if (timer) {
        clearTimeout(timer);
        timer = undefined;
      }
    };

    const onMove = (event: MouseEvent) => {
      if (locked) {
        clearTimer();
        return;
      }
      const menu = menuRef.current;
      if (!menu) return;

      // Measure the card and (when open) its dropdown, which is absolutely positioned below
      // the card and thus outside its bounding box. querySelector works across the shadow
      // boundary; `event.target` does not (it retargets to the shadow host).
      const rects = [menu.getBoundingClientRect()];
      const dropdown = menu.querySelector('[data-menu-dropdown]');
      if (dropdown) rects.push(dropdown.getBoundingClientRect());

      const near = rects.some((rect) => {
        const dx = Math.max(rect.left - event.clientX, 0, event.clientX - rect.right);
        const dy = Math.max(rect.top - event.clientY, 0, event.clientY - rect.bottom);
        return Math.hypot(dx, dy) <= PROXIMITY_PX;
      });

      if (near) {
        clearTimer();
      } else if (!timer) {
        timer = setTimeout(closeMenu, CLOSE_GRACE_MS);
      }
    };

    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeMenu();
    };

    document.addEventListener('mousemove', onMove);
    document.addEventListener('keydown', onKey);
    return () => {
      clearTimer();
      document.removeEventListener('mousemove', onMove);
      document.removeEventListener('keydown', onKey);
    };
  }, [openTarget, locked]);

  if (!openTarget || !entry || tabs.length === 0) return null;

  return (
    <div
      ref={menuRef}
      style={{ top: pos.top, left: pos.left, width: MENU_WIDTH }}
      className="fixed z-[2147483647] rounded-lg border border-gray-200 bg-white text-gray-900 shadow-2xl dark:border-gray-700 dark:bg-[#111111] dark:text-gray-100"
    >
      {mode === 'feedback' && feedbackCtx ? (
        <FeedbackForm
          isPositive={feedbackCtx.isPositive}
          targetLabel={feedbackCtx.targetLabel}
          reactions={feedbackCtx.reactions}
          status={feedback}
          onSend={handleSendFeedback}
          onClose={closeMenu}
        />
      ) : mode === 'share' && shareCtx ? (
        <ShareForm
          predictionId={shareCtx.predictionId}
          targetId={shareCtx.targetId}
          existingUrl={entry.verify.shares?.[shareCtx.targetId]}
          onShared={(url) => recordShare(shareCtx.src, shareCtx.targetId, url)}
          onClose={closeMenu}
        />
      ) : (
        <>
          <TargetTabs tabs={tabs} active={activeTab} onSelect={setActive} onClose={closeMenu} />
          <TargetPanel category={activeTab} entry={entry} />
          {entry.verify.state === 'error' && (
            <div className="flex items-center justify-between gap-3 border-t border-gray-200 px-4 py-2 dark:border-gray-700">
              <p role="alert" className="text-xs text-red-600 dark:text-red-400">
                ⚠ {entry.verify.error || t('badge_error_verify')}
              </p>
              {remedy && (
                <button
                  type="button"
                  onClick={() => openTab(browser.runtime.getURL(`/options.html#${remedy}`))}
                  className="shrink-0 cursor-pointer rounded-md border border-gray-300 px-2 py-1 text-xs font-medium text-gray-700 transition-colors hover:bg-gray-100 dark:border-gray-700 dark:text-gray-200 dark:hover:bg-gray-800"
                >
                  {t(REMEDY_LABEL_KEYS[remedy])}
                </button>
              )}
            </div>
          )}
          <div className="border-t border-gray-200 p-3 dark:border-gray-700">
            <MenuFooter
              entry={entry}
              settings={settings}
              canFeedback={canFeedback}
              feedbackGiven={activeItem ? entry.verify.feedback?.[activeItem.targetId] : undefined}
              onFeedback={startFeedback}
              onShare={startShare}
            />
          </div>
        </>
      )}
    </div>
  );
}
