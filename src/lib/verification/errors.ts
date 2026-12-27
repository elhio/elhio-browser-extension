import { ApiError } from '@/lib/api/errors';
import { t, type MessageKey } from '@/lib/i18n';

/** Why a closer check gave no result, as far as the user can do something about it. */
export type VerifyFailure =
  | 'outOfTokens'
  | 'spaceGone'
  | 'limit'
  | 'unsupportedMedia'
  | 'tooLarge'
  | 'server'
  | 'upload'
  | 'image'
  | 'offline'
  | 'timeout'
  | 'failed';

/** What the menu offers next to the message: the way to more tokens, or to the choice of a space. */
export type VerifyRemedy = 'tokens' | 'spaces';

/**
 * A failure whose reason is known where it happens.
 *
 * The same status means different things along the way: a 404 is a missing space when the prediction
 * is created, and a missing prediction afterwards. So the steps of a check name the reason themselves
 * wherever the status alone would mislead.
 */
export class VerificationError extends Error {
  constructor(
    readonly reason: VerifyFailure,
    options?: ErrorOptions
  ) {
    super(reason, options);
    this.name = 'VerificationError';
  }
}

const MESSAGE_KEYS: Record<VerifyFailure, MessageKey> = {
  outOfTokens: 'verify_error_out_of_tokens',
  spaceGone: 'verify_error_space_gone',
  limit: 'verify_error_limit',
  unsupportedMedia: 'verify_error_unsupported_media',
  tooLarge: 'verify_error_too_large',
  server: 'verify_error_server',
  upload: 'verify_error_upload',
  image: 'verify_error_image',
  offline: 'error_offline',
  timeout: 'verify_error_timeout',
  failed: 'badge_error_verify',
};

const REMEDIES: Partial<Record<VerifyFailure, VerifyRemedy>> = {
  outOfTokens: 'tokens',
  spaceGone: 'spaces',
};

/** No answer came at all: `fetch` rejects with a `TypeError`, or the browser knows it is offline. */
function isOffline(error: unknown): boolean {
  return error instanceof TypeError || (typeof navigator !== 'undefined' && navigator.onLine === false);
}

/** A 401 that reaches a caller has ended the session, and carries the localized reason. */
function sessionMessage(error: unknown): string | undefined {
  return error instanceof ApiError && error.status === 401 ? error.message : undefined;
}

/**
 * The message of a rate limit's refusal, with the wait it names: in seconds under a minute, in whole
 * minutes from there, as on the website.
 */
function tooFastMessage(seconds: number): string {
  if (seconds < 60) {
    return seconds === 1 ? t('verify_error_too_fast_one') : t('verify_error_too_fast', String(seconds));
  }
  const minutes = Math.ceil(seconds / 60);
  return minutes === 1
    ? t('verify_error_too_fast_minutes_one')
    : t('verify_error_too_fast_minutes', String(minutes));
}

function reasonOf(error: unknown): VerifyFailure {
  if (isOffline(error)) return 'offline';
  if (error instanceof VerificationError) return error.reason;
  if (!(error instanceof ApiError)) return 'failed';

  const { status } = error;
  if (status === 402) return 'outOfTokens';
  if (status === 404) return 'spaceGone';
  if (status === 413) return 'tooLarge';
  if (status === 429) return 'limit';
  if (status === 400 || status === 422) return 'unsupportedMedia';
  return status >= 500 ? 'server' : 'failed';
}

/**
 * The message, and where the user can fix it, for anything a closer check throws.
 *
 * A 429 with a wait (`retryAfter`) is the rate limit's, which passes by itself, so the message says
 * when. One without is a quota's, and gets the general limit message.
 */
export function describeVerifyError(error: unknown): { error: string; remedy?: VerifyRemedy } {
  const session = sessionMessage(error);
  if (session) return { error: session };

  const reason = reasonOf(error);
  const wait = reason === 'limit' && error instanceof ApiError ? error.retryAfter : undefined;
  if (wait !== undefined) return { error: tooFastMessage(wait) };
  const remedy = REMEDIES[reason];
  return { error: t(MESSAGE_KEYS[reason]), ...(remedy ? { remedy } : {}) };
}

/** The message for a share link that couldn't be created. */
export function describeShareError(error: unknown): string {
  const session = sessionMessage(error);
  if (session) return session;
  if (error instanceof ApiError && error.status === 410) return t('menu_share_error_expired');
  return t(isOffline(error) ? 'error_offline' : 'menu_share_error');
}

/**
 * The message for feedback that couldn't be saved. The API takes one reaction per result, so a 409
 * says that it already has one.
 */
export function describeReactionError(error: unknown): { error: string; alreadyGiven: boolean } {
  const session = sessionMessage(error);
  if (session) return { error: session, alreadyGiven: false };
  if (error instanceof ApiError && error.status === 409) {
    return { error: t('menu_feedback_error_given'), alreadyGiven: true };
  }
  return { error: t(isOffline(error) ? 'error_offline' : 'menu_feedback_error'), alreadyGiven: false };
}
