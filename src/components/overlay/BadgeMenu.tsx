import { useEffect, useLayoutEffect, useRef, useState } from 'react';

import { t } from '@/lib/i18n';
import type { DetectionCategory } from '@/lib/detection';
import { closeMenu, recordFeedback, recordShare, type OverlayEntry } from '@/lib/overlay/store';
import { focusActivatedRing } from '@/lib/overlay/badgeLayer';
import { loadMenuFont } from '@/lib/overlay/menuFont';
import { resolveTargetView } from '@/lib/overlay/targetView';
import { submitReaction, type SubmitReactionResponse } from '@/lib/messaging/reactionMessages';
import { DETECTION_CATEGORIES, TARGET_NAME_KEYS } from '@/lib/settings/choices';
import { useMenuSnapshot } from './useMenuSnapshot';
import { TargetTabs } from './TargetTabs';
import { TargetPanel } from './TargetPanel';
import { MenuFooter } from './MenuFooter';
import { FeedbackForm, type FeedbackStatus } from './FeedbackForm';
import { ShareForm } from './ShareForm';

const MENU_WIDTH = 320;
/** The menu's distance to the window's edges. */
const EDGE_PX = 8;
/** From the image's top to the menu's, so that the ring stays visible. */
const BELOW_RING_PX = 32;
/** Keep the menu open while the pointer is within this many px of it. */
const PROXIMITY_PX = 48;
const CLOSE_GRACE_MS = 300;

type MenuMode = 'result' | 'feedback' | 'share';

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
    if (view.verdict === 'strong' && (!best || view.score > best.score)) {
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
  /** Whether the pointer has been at the menu since its content last changed; only then can it leave. */
  const pointerNear = useRef(false);
  const sendingFor = useRef<FeedbackContext | null>(null);
  const [active, setActive] = useState<DetectionCategory>('aiGenerated');
  const [prevSrc, setPrevSrc] = useState<string | null>(null);
  const [pos, setPos] = useState({ top: 0, left: 0 });
  const [mode, setMode] = useState<MenuMode>('result');
  const [feedbackCtx, setFeedbackCtx] = useState<FeedbackContext | null>(null);
  const [feedback, setFeedback] = useState<FeedbackStatus>({ state: 'editing' });
  const [shareCtx, setShareCtx] = useState<ShareContext | null>(null);

  const tabs = DETECTION_CATEGORIES.filter((category) => settings.targets[category]);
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
  const canFeedback = Boolean(verifyData && activeItem);
  const locked = verifying || mode !== 'result';

  /** Back from a form. The thumb that was given is marked there. */
  const showResult = () => {
    setMode('result');
    setFeedbackCtx(null);
    setShareCtx(null);
  };

  const startFeedback = (isPositive: boolean) => {
    if (!verifyData || !activeItem || !src) return;
    reactedRef.current = false;
    setFeedback({ state: 'editing' });
    setFeedbackCtx({
      src,
      isPositive,
      targetId: activeItem.targetId,
      targetLabel: t(TARGET_NAME_KEYS[activeTab]),
      reactions: activeItem.reactions ?? {},
      predictionId: verifyData.predictionId,
    });
    setMode('feedback');
  };

  const startShare = () => {
    if (!verifyData || !activeItem || !src) return;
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
    if (response.success) showResult();
    else setFeedback({ state: 'failed', error: response.error, alreadyGiven: response.alreadyGiven });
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

  // Anchor to the top-right of the image's *visible* box, and stay in the window when the content grows
  useLayoutEffect(() => {
    const anchor = openTarget?.anchor;
    const menu = menuRef.current;
    if (!anchor || !menu) return;

    const place = () => {
      const { width, height } = menu.getBoundingClientRect();
      const left = Math.max(EDGE_PX, Math.min(anchor.right - width, window.innerWidth - width - EDGE_PX));
      const top = Math.max(EDGE_PX, Math.min(anchor.top + BELOW_RING_PX, window.innerHeight - height - EDGE_PX));
      setPos((previous) => (previous.top === top && previous.left === left ? previous : { top, left }));
    };
    place();

    const observer = new ResizeObserver(place);
    observer.observe(menu);
    return () => observer.disconnect();
  }, [openTarget?.anchor]);

  // Another view may be so much smaller that the pointer is suddenly far away, without having moved
  useEffect(() => {
    pointerNear.current = false;
  }, [mode, entry?.verify.state]);

  // The keyboard moves into the menu when it opens, and back to the ring when it closes
  useEffect(() => {
    if (!src) return;
    void loadMenuFont();
    menuRef.current?.focus({ preventScroll: true });
    return () => {
      // Elsewhere only if the user has moved on to the page meanwhile
      if (document.activeElement === document.body) focusActivatedRing();
    };
  }, [src]);

  // The button that changed the view is gone, so the keyboard would be back at the page's start
  useEffect(() => {
    menuRef.current?.focus({ preventScroll: true });
  }, [mode]);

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

    // Only the user closes the menu: a website's made-up events would drop a form being filled in
    const onMove = (event: MouseEvent) => {
      if (!event.isTrusted) return;
      if (locked) {
        clearTimer();
        return;
      }
      const menu = menuRef.current;
      if (!menu) return;

      const rect = menu.getBoundingClientRect();
      const dx = Math.max(rect.left - event.clientX, 0, event.clientX - rect.right);
      const dy = Math.max(rect.top - event.clientY, 0, event.clientY - rect.bottom);

      if (Math.hypot(dx, dy) <= PROXIMITY_PX) {
        pointerNear.current = true;
        clearTimer();
      } else if (pointerNear.current && !timer) {
        timer = setTimeout(closeMenu, CLOSE_GRACE_MS);
      }
    };

    const onKey = (event: KeyboardEvent) => {
      if (event.isTrusted && event.key === 'Escape') closeMenu();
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
      role="dialog"
      aria-label={t('popover_title')}
      tabIndex={-1}
      style={{
        ...pos,
        width: `min(${MENU_WIDTH}px, 100vw - ${2 * EDGE_PX}px)`,
        maxHeight: `calc(100dvh - ${2 * EDGE_PX}px)`,
      }}
      className="fixed z-[2147483647] overflow-y-auto rounded-xl bg-popover font-sans text-sm text-popover-foreground shadow-lg ring-1 ring-foreground/10 outline-none"
    >
      {mode === 'feedback' && feedbackCtx ? (
        <FeedbackForm
          isPositive={feedbackCtx.isPositive}
          targetLabel={feedbackCtx.targetLabel}
          reactions={feedbackCtx.reactions}
          status={feedback}
          onSend={handleSendFeedback}
          onBack={showResult}
          onClose={closeMenu}
        />
      ) : mode === 'share' && shareCtx ? (
        <ShareForm
          predictionId={shareCtx.predictionId}
          targetId={shareCtx.targetId}
          existingUrl={entry.verify.shares?.[shareCtx.targetId]}
          onShared={(url) => recordShare(shareCtx.src, shareCtx.targetId, url)}
          onBack={showResult}
          onClose={closeMenu}
        />
      ) : (
        <>
          <TargetTabs entry={entry} tabs={tabs} active={activeTab} onSelect={setActive} onClose={closeMenu} />
          <TargetPanel category={activeTab} entry={entry} settings={settings} />
          <MenuFooter
            entry={entry}
            element={openTarget.element}
            settings={settings}
            canFeedback={canFeedback}
            feedbackGiven={activeItem ? entry.verify.feedback?.[activeItem.targetId] : undefined}
            onFeedback={startFeedback}
            onShare={startShare}
          />
        </>
      )}
    </div>
  );
}
