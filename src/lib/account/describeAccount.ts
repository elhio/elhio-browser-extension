import type { UserUsage } from '@/lib/api/usage';
import { formatNumber, t } from '@/lib/i18n';

/**
 * The token count as a sentence, and how much of the budget is used.
 *
 * @param usage - The current billing cycle, absent until the API answered
 * @returns The text, and the share from 0 to 100 for a progress bar
 */
export function describeUsage(usage: UserUsage | undefined): { text: string; percent: number } {
  const used = usage?.consumed_tokens ?? 0;
  const limit = usage ? usage.base_tokens + usage.purchased_tokens + usage.rewarded_tokens : 0;

  return {
    text: t('settings_account_tokens_used', [formatNumber(used), formatNumber(limit)]),
    percent: limit > 0 ? Math.min(100, (used / limit) * 100) : 0,
  };
}

/** The first two initials of a name, for an avatar without a picture, or '?' without a name. */
export function initials(name: string | undefined): string {
  const letters = (name ?? '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0])
    .join('');
  return letters.toUpperCase() || '?';
}
