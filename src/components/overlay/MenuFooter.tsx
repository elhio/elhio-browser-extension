import { useReducer, type MouseEvent, type ReactNode } from 'react';
import { browser } from 'wxt/browser';
import { clsx } from 'cn/lite';
import { ForwardIcon, ThumbsDownIcon, ThumbsUpIcon } from 'lucide-react';

import { buttonVariants } from '@/components/ui/variants';
import { t, type MessageKey } from '@/lib/i18n';
import { BUY_TOKENS_HASH } from '@/lib/account/buyTokensInApp';
import { websiteAuthUrl, websiteBillingUrl } from '@/lib/website/urls';
import { lookCloser } from '@/lib/overlay/lookCloser';
import { menuActions, type MenuActionKind } from '@/lib/overlay/menuActions';
import { clearVerifyError, type OverlayEntry, type OverlaySettings } from '@/lib/overlay/store';
import {
  getCurrentAction,
  hideImage,
  isImageFlaggedForAction,
  isImageRevealed,
  revealImage,
} from '@/lib/overlay/applyAction';
import { openTab } from '@/lib/messaging/openTab';
import { MenuButton } from './MenuButton';

const LABEL_KEYS: Record<MenuActionKind, MessageKey> = {
  reveal: 'menu_action_reveal',
  hide: 'menu_action_hide',
  verify: 'menu_action_verify',
  login: 'settings_account_sign_in',
  chooseSpace: 'menu_action_choose_space',
  buyTokens: 'settings_account_buy_tokens',
};

/**
 * Where the way to the closer check leads, if it is on another page.
 *
 * - Logging in must land on the login page, not the site root: the root is the marketing page and carries the
 *   pricing table, which makes a "Log in" button read as a purchase call-to-action (guideline 3.1.1).
 * - Safari may not link to a payment page (guideline 3.1.1(a)), and a website can't open the app: there the settings
 *   page opens the app's token store.
 */
function pageOf(kind: MenuActionKind): string | null {
  switch (kind) {
    case 'login':
      return websiteAuthUrl('login');
    case 'chooseSpace':
      return browser.runtime.getURL('/options.html#spaces');
    case 'buyTokens':
      return import.meta.env.SAFARI
        ? browser.runtime.getURL(`/options.html${BUY_TOKENS_HASH}`)
        : websiteBillingUrl({ bundle: true });
    default:
      return null;
  }
}

interface MenuFooterProps {
  entry: OverlayEntry;
  /** The copy of the image whose ring opened the menu. */
  element: HTMLImageElement;
  settings: OverlaySettings;
  /** Whether feedback/share actions can be offered (a verified target is on the active tab). */
  canFeedback: boolean;
  /** Feedback already given on that target: right, wrong, `null` when unknown; `undefined` for none. */
  feedbackGiven: boolean | null | undefined;
  onFeedback: (isPositive: boolean) => void;
  onShare: () => void;
}

/**
 * What can be done with the image: the next step in the right corner, uncovering the image beside it, and on
 * the left, once Elhio has looked closer, sharing and the two thumbs, as below a result on the website.
 */
export function MenuFooter({
  entry,
  element,
  settings,
  canFeedback,
  feedbackGiven,
  onFeedback,
  onShare,
}: MenuFooterProps) {
  const [, force] = useReducer((n: number) => n + 1, 0);

  const action = getCurrentAction();
  const coverable = isImageFlaggedForAction(element) && (action === 'blur' || action === 'hide');
  const actions = menuActions({
    signedIn: settings.signedIn,
    hasSpace: !!settings.verificatorSpace,
    verify: entry.verify,
    cover: !coverable ? null : isImageRevealed(element) ? 'uncovered' : 'covered',
  });

  const run = (kind: MenuActionKind, event: MouseEvent) => {
    const page = pageOf(kind);
    if (page) {
      openTab(page);
      // Whoever comes back with tokens or a space can try again
      clearVerifyError(entry.src);
    } else if (kind === 'verify') {
      // A token is spent only on the user's own click, never on one the website made up
      if (event.isTrusted) void lookCloser(entry.src);
    } else {
      (kind === 'reveal' ? revealImage : hideImage)(element);
      force();
    }
  };

  if (actions.length === 0 && !canFeedback) return null;
  const reacted = feedbackGiven !== undefined;

  return (
    <div className="flex items-center gap-2 px-4 pb-4">
      {canFeedback && (
        <div role="group" aria-label={t('menu_result_actions')} className="flex">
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
        </div>
      )}
      {actions.length > 0 && (
        <div className="ml-auto flex flex-wrap justify-end gap-2">
          {actions.map((kind, index) => (
            <MenuButton
              key={kind}
              // Covering the image again is never the next step, so it stays quiet even in the corner
              variant={index === actions.length - 1 && kind !== 'hide' ? 'default' : 'outline'}
              busy={kind === 'verify' && entry.verify.state === 'pending'}
              onClick={(event) => run(kind, event)}
            >
              {t(LABEL_KEYS[kind])}
            </MenuButton>
          ))}
        </div>
      )}
    </div>
  );
}

/** One of the joined buttons, like the website's button group. */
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
      className={clsx(
        buttonVariants({ variant: 'outline', size: 'icon' }),
        // Joined without merging: each override wins by a more specific selector instead
        'cursor-pointer not-first:rounded-l-none not-first:border-l-0 not-last:rounded-r-none focus-visible:z-10',
        'aria-pressed:bg-muted aria-pressed:disabled:opacity-100 aria-pressed:dark:bg-muted'
      )}
    >
      {children}
    </button>
  );
}
