import { useReducer, type ReactNode } from 'react';
import { browser } from 'wxt/browser';
import { cn } from 'cn';
import { ForwardIcon, ThumbsDownIcon, ThumbsUpIcon } from 'lucide-react';

import { buttonVariants } from '@/components/ui/variants';
import { t } from '@/lib/i18n';
import { websiteAuthUrl } from '@/lib/website/urls';
import { lookCloser } from '@/lib/overlay/lookCloser';
import type { OverlayEntry, OverlaySettings } from '@/lib/overlay/store';
import {
  getCurrentAction,
  hideImage,
  isImageFlaggedForAction,
  isImageRevealed,
  revealImage,
} from '@/lib/overlay/applyAction';
import { openTab } from '@/lib/messaging/openTab';

interface MenuAction {
  label: string;
  run: () => void;
  disabled?: boolean;
}

interface MenuFooterProps {
  entry: OverlayEntry;
  settings: OverlaySettings;
  /** Whether feedback/share actions can be offered (a verified target is on the active tab). */
  canFeedback: boolean;
  /** Feedback already given on that target: right, wrong, `null` when unknown; `undefined` for none. */
  feedbackGiven: boolean | null | undefined;
  onFeedback: (isPositive: boolean) => void;
  onShare: () => void;
}

/**
 * What can be done with the image: one main action, at most one other beside it, and, once Elhio has
 * looked closer, sharing and the two thumbs, as below a result on the website.
 */
export function MenuFooter({ entry, settings, canFeedback, feedbackGiven, onFeedback, onShare }: MenuFooterProps) {
  const [, force] = useReducer((n: number) => n + 1, 0);

  const element = entry.element;
  const signedIn = !!settings.token;
  const action = getCurrentAction();
  const coverable = isImageFlaggedForAction(element) && (action === 'blur' || action === 'hide');
  const verifyDone = entry.verify.state === 'done';

  // What the page shows of the image: uncover it, or cover it again
  const cover: MenuAction | undefined = !coverable
    ? undefined
    : isImageRevealed(element)
      ? { label: t('menu_action_hide'), run: () => { hideImage(element); force(); } }
      : { label: t('menu_action_reveal'), run: () => { revealImage(element); force(); } };

  // The closer check, or what it still needs
  let closer: MenuAction;
  if (entry.verify.state === 'pending') {
    closer = { label: t('menu_action_verifying'), run: () => {}, disabled: true };
  } else if (!signedIn) {
    // Must land on the login page, not the site root: the root is the marketing page and carries the
    // pricing table, which makes a "Log in" button read as a purchase call-to-action (guideline 3.1.1).
    closer = { label: t('menu_action_signin'), run: () => openTab(websiteAuthUrl('login')) };
  } else if (!settings.verificatorSpace) {
    closer = {
      label: t('menu_action_choose_space'),
      run: () => openTab(browser.runtime.getURL('/options.html#spaces')),
    };
  } else {
    closer = { label: t('menu_action_verify'), run: () => void lookCloser(entry.src), disabled: verifyDone };
  }

  // A check that is done has nothing left to offer, so uncovering the image comes first then
  const [main, other] = verifyDone && cover ? [cover] : [closer, cover];
  const reacted = feedbackGiven !== undefined;

  return (
    <div className="flex gap-2 px-4 pb-4">
      {[main, other].map(
        (item, index) =>
          item && (
            <button
              key={index}
              type="button"
              onClick={item.run}
              disabled={item.disabled}
              className={cn(buttonVariants({ variant: index === 0 ? 'default' : 'outline' }), 'min-w-0 flex-1 cursor-pointer')}
            >
              <span className="truncate">{item.label}</span>
            </button>
          )
      )}
      {canFeedback && (
        <>
          <IconAction label={t('menu_share_title')} onClick={onShare}>
            <ForwardIcon aria-hidden="true" />
          </IconAction>
          <IconAction
            label={t('menu_action_mark_incorrect')}
            onClick={() => onFeedback(false)}
            disabled={reacted}
            chosen={feedbackGiven === false}
          >
            <ThumbsDownIcon aria-hidden="true" />
          </IconAction>
          <IconAction
            label={t('menu_action_mark_correct')}
            onClick={() => onFeedback(true)}
            disabled={reacted}
            chosen={feedbackGiven === true}
          >
            <ThumbsUpIcon aria-hidden="true" />
          </IconAction>
        </>
      )}
    </div>
  );
}

function IconAction({
  label,
  onClick,
  disabled = false,
  chosen = false,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  /** The answer already given: it stays readable while both thumbs are disabled. */
  chosen?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={chosen || undefined}
      onClick={onClick}
      disabled={disabled}
      className={cn(
        buttonVariants({ variant: 'outline', size: 'icon' }),
        'cursor-pointer',
        chosen && 'bg-muted disabled:opacity-100'
      )}
    >
      {children}
    </button>
  );
}
