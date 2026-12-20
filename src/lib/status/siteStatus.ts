import type { TabStats } from '@/lib/messaging/tabStatsMessages';
import { isSkipped } from '@/lib/settings/skippedSites';

/**
 * What Elhio does on the website in the active tab.
 *
 * - `off`: switched off everywhere
 * - `unsupported`: not a website, such as a new tab, or one where browsers let no extension in, such as
 *   their own stores
 * - `skipped`: on the list of sites Elhio skips
 * - `unreached`: the page was open before the extension and has to be reloaded
 * - `waiting`: checking, without a result so far
 * - `clear`, `flagged`: checking, with results
 */
export type SiteStatus =
  | 'off'
  | 'unsupported'
  | 'skipped'
  | 'unreached'
  | 'waiting'
  | 'clear'
  | 'flagged';

/** Where a reload would not help: Chrome's stores and Firefox's `extensions.webextensions.restrictedDomains`. */
const BLOCKED_HOSTS = new Set([
  'chromewebstore.google.com',
  'accounts-static.cdn.mozilla.net',
  'accounts.firefox.com',
  'addons.cdn.mozilla.net',
  'addons.mozilla.org',
  'api.accounts.firefox.com',
  'content.cdn.mozilla.net',
  'discovery.addons.mozilla.org',
  'oauth.accounts.firefox.com',
  'profile.accounts.firefox.com',
  'support.mozilla.org',
  'sync.services.mozilla.com',
]);

/** The host of a website's address, or `null` for anything that isn't a website. */
export function websiteHost(url: string | undefined): string | null {
  try {
    const { protocol, hostname } = new URL(url ?? '');
    return protocol === 'http:' || protocol === 'https:' ? hostname : null;
  } catch {
    return null;
  }
}

/**
 * Sums up what happens on a website, the most telling reason first.
 *
 * @param site.isActive - Whether the extension is switched on
 * @param site.exceptionSites - The hosts it skips
 * @param site.host - The website's host, `null` for a page that isn't a website
 * @param site.stats - The page's counts, `null` without an answer
 * @param site.isSilent - Whether the page has loaded and still doesn't answer
 */
export function getSiteStatus({
  isActive,
  exceptionSites,
  host,
  stats,
  isSilent,
}: {
  isActive: boolean;
  exceptionSites: readonly string[];
  host: string | null;
  stats: TabStats | null;
  isSilent: boolean;
}): SiteStatus {
  if (!isActive) return 'off';
  if (host === null) return 'unsupported';
  if (isSkipped(host, exceptionSites)) return 'skipped';
  if (isSilent) return BLOCKED_HOSTS.has(host) ? 'unsupported' : 'unreached';
  if (!stats || stats.checked === 0) return 'waiting';
  return stats.flagged > 0 ? 'flagged' : 'clear';
}
