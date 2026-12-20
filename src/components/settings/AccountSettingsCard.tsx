import { useEffect, useState, type ReactNode } from 'react';
import { browser } from 'wxt/browser';
import { LayoutGridIcon, LogInIcon, LogOutIcon, SettingsIcon, Trash2Icon } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';

import { SettingsSection } from './SettingsSection';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Skeleton } from '@/components/ui/skeleton';
import { Spinner } from '@/components/ui/spinner';
import { buttonVariants } from '@/components/ui/variants';
import { formatNumber, t } from '@/lib/i18n';
import {
  websiteAccountUrl,
  websiteAuthUrl,
  websiteBillingUrl,
  websiteDashboardUrl,
  websiteProfileUrl,
} from '@/lib/website/urls';
import { settings } from '@/lib/settings';
import { endSession, sessionKey } from '@/lib/auth/session';
import { fetchSubscription, fetchUserProfile, fetchUserUsage, isSessionRejected } from '@/lib/api';

/** The rows' text lines up with the page's, their hover reaches past it. */
const MENU_ROW = buttonVariants({ variant: 'ghost', className: '-mx-2.5 cursor-pointer justify-start gap-3' });

/**
 * One row in the menu block: a link when `href` is given, a button otherwise. Both render the same
 * way, which is what keeps the four rows visually identical despite two of them leaving the page.
 *
 * @property icon - The leading glyph, sized by the button it sits in
 * @property label - The row's text
 * @property href - Where the row leads. Given one it renders as an external link, opening in a new
 *   tab; without one it renders as a button and `onClick` is what it does
 * @property title - Native tooltip text, used where a row needs to explain what it will open
 * @property onClick - What a button row does when pressed. Ignored when `href` is set
 */
function MenuRow({
  icon,
  label,
  href,
  title,
  onClick,
}: {
  icon: ReactNode;
  label: string;
  href?: string;
  title?: string;
  onClick?: () => void;
}) {
  const content = (
    <>
      {icon}
      {label}
    </>
  );

  return href ? (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      title={title}
      className={MENU_ROW}
    >
      {content}
    </a>
  ) : (
    <button
      type="button"
      onClick={onClick}
      title={title}
      className={MENU_ROW}
    >
      {content}
    </button>
  );
}

/**
 * The avatar, name and plan line, linking to the user's public profile when there is one to link to.
 *
 * A profile needs the handle from the API, so a failed profile query leaves the row as plain text
 * rather than as a link to `/users/undefined`.
 *
 * @property href - The user's public profile. Omitted when the handle is unknown, which downgrades
 *   the row to plain text rather than pointing it at a profile that cannot exist
 * @property children - The avatar and the two text lines, passed in so this component decides only
 *   whether the row is a link
 */
function IdentityRow({ href, children }: { href?: string; children: ReactNode }) {
  const className = 'flex items-center gap-3 self-start rounded-md py-2 text-left';

  return href ? (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={className}
    >
      {children}
    </a>
  ) : (
    <div className={className}>{children}</div>
  );
}

/**
 * The token count and the bar, as one target opening the billing page.
 *
 * Like the identity row it answers hover with nothing but the cursor. The call to action below it
 * stays a separate link: that one carries the bundle parameter, and it is the one control here
 *
 *
 * @property children - The token count and the progress bar, wrapped as a single click target
 */
function UsageSummary({ children }: { children: ReactNode }) {
  if (import.meta.env.SAFARI) return <>{children}</>;

  return (
    <a
      href={websiteBillingUrl()}
      target="_blank"
      rel="noopener noreferrer"
      className="block rounded-md"
    >
      {children}
    </a>
  );
}

/**
 * The call to action under the usage bar, which is where the two purchase routes part company.
 *
 * Everywhere but Safari it stays what it always was: a link to the billing page, carrying the bundle
 * parameter so the site opens on the right card. The Safari build may not link out at all — review
 * guideline 3.1.1(a) forbids an App Store app pointing customers at another way to pay — so it opens
 * the container app instead, which is the only place StoreKit can present a payment sheet.
 *
 * When a Safari user's plan forbids bundles there is nothing honest left to offer, so nothing is
 * rendered. The other builds still show "Upgrade your plan" and link to it.
 *
 * @property label - "Buy tokens" or "Upgrade your plan", already chosen by the caller
 * @property allowBundlePurchase - Whether the plan allows buying bundles at all
 * @property onBuyInApp - Hands the session to the container app and launches it. Safari only
 */
function PurchaseCall({
  label,
  allowBundlePurchase,
  onBuyInApp,
}: {
  label: string;
  allowBundlePurchase: boolean;
  onBuyInApp: () => void;
}) {
  const className =
    'mt-2 inline-block type-caption font-medium underline underline-offset-4 hover:decoration-2';

  if (import.meta.env.SAFARI) {
    if (!allowBundlePurchase) return null;

    return (
      <button
        type="button"
        onClick={onBuyInApp}
        data-testid="account-buy-tokens"
        className={`${className} cursor-pointer`}
      >
        {label}
      </button>
    );
  }

  return (
    <a
      href={websiteBillingUrl({ bundle: allowBundlePurchase })}
      target="_blank"
      rel="noopener noreferrer"
      data-testid="account-buy-tokens"
      className={className}
    >
      {label}
    </a>
  );
}

/**
 * The account section of the settings page, mirroring the website's user menu.
 *
 * Renders one of four states, decided by whether there is a session and what the profile call
 * answered: the loading skeleton, the sign-in button, the signed-in menu, or a notice that the
 * account could not be read. See `isSessionOver` for what separates the last two, which is the
 * difference between a session that has ended and a server that cannot be reached.
 */
export function AccountSettingsCard() {
  const [session, setSession] = useState<string | null | undefined>(undefined);
  const [isWaitingAuth, setIsWaitingAuth] = useState(false);
  // Safari only: set when the container app has been sent to, so returning here refreshes the balance
  const [isBuyingInApp, setIsBuyingInApp] = useState(false);

  const loginUrl = websiteAuthUrl('login');

  /**
   * Falls back to the user's initials when there is no avatar to show.
   *
   * @param name - The user's full name, absent until the profile arrives
   * @returns Up to two uppercase letters, or '?' when there is no name to take them from
   */
  const getInitials = (name?: string) => {
    if (!name) return '?';
    return name
      .split(' ')
      .map((n) => n[0])
      .join('')
      .substring(0, 2)
      .toUpperCase();
  };

  useEffect(() => {
    let isMounted = true;

    settings.getValue().then((res) => {
      if (!isMounted) return;
      setSession(sessionKey(res));
    });

    const unwatch = settings.watch((newSettings) => {
      if (!newSettings || !isMounted) return;
      setSession(sessionKey(newSettings));
      // The background stores the session; arriving here is what ends the wait.
      if (newSettings.refreshToken) setIsWaitingAuth(false);
    });

    return () => {
      isMounted = false;
      unwatch();
    };
  }, []);

  // An access token that ran out is renewed by the request itself; only the API refusing the
  // renewal ends the session
  const isTokenUsable = !!session;

  const {
    data: userData,
    isLoading: isUserLoading,
    isError: isUserError,
    error: userError,
    refetch: refetchUser,
  } = useQuery({
    queryKey: ['userProfile', session],
    queryFn: () => fetchUserProfile(),
    enabled: isTokenUsable,
    staleTime: 1000 * 60 * 5,
  });

  const {
    data: usage,
    isLoading: isUsageLoading,
    isError: isUsageError,
    refetch: refetchUsage,
  } = useQuery({
    queryKey: ['userUsage', session],
    queryFn: () => fetchUserUsage(),
    enabled: isTokenUsable,
    staleTime: 1000 * 60 * 5,
  });

  const { data: subscription, refetch: refetchSubscription } = useQuery({
    queryKey: ['subscription', session],
    queryFn: () => fetchSubscription(),
    enabled: isTokenUsable,
    staleTime: 1000 * 60 * 5,
  });

  const isSessionOver = isUserError && isSessionRejected(userError);
  const isAccountUnavailable = isUserError && !isSessionOver && !userData;
  const isAuthenticated = isTokenUsable && !isSessionOver;
  const isLoading = session === undefined || (isTokenUsable && isUserLoading);

  const handleRetry = () => {
    void refetchUser();
    void refetchUsage();
    void refetchSubscription();
  };

  const tokensUsed = usage?.consumed_tokens ?? 0;
  const tokensLimit = usage
    ? usage.base_tokens + usage.purchased_tokens + usage.rewarded_tokens
    : 0;
  const usedPercent = tokensLimit > 0 ? Math.min(100, (tokensUsed / tokensLimit) * 100) : 0;

  const allowBundlePurchase = subscription?.allow_bundle_purchases ?? false;

  const ctaLabel = allowBundlePurchase
    ? t('settings_account_buy_tokens')
    : t('settings_account_upgrade_plan');

  const isRestricted = userData?.is_restricted ?? false;

  const profileUrl = userData?.name ? websiteProfileUrl(userData.name) : undefined;

  const handleLoginClick = async () => {
    setIsWaitingAuth(true);
    await browser.tabs.create({ url: loginUrl, active: true });
    setTimeout(() => setIsWaitingAuth(false), 10000);
  };

  // Signs out of the extension only — the website session is deliberately left alone. An extension
  // yanking the user out of a site they may have open in another tab is the surprising behaviour;
  // the sync runs the other way (see `endSession`'s callers). The extension's own session is ended
  // at the API too, so it leaves the user's session list on the website.
  const handleLogout = () => endSession();

  // Safari only. The purchase itself belongs to the container app: StoreKit will not present a
  // payment sheet from the extension's native handler, which has no window to anchor one to. So the
  // session is handed over first and the app is launched second — awaiting is what puts them in that
  // order. Navigating to the app's scheme hands off without unloading this page.
  //
  // Dynamically imported inside the build guard so none of it reaches the Chrome or Firefox bundles,
  // where there is no app to hand anything to.
  const handleBuyTokens = async () => {
    if (!import.meta.env.SAFARI) return;

    setIsBuyingInApp(true);

    const [{ requestStoreHandover }, { APP_STORE_URL }] = await Promise.all([
      import('@/lib/messaging/storeHandover'),
      import('@/lib/native/nativeApplication'),
    ]);

    await requestStoreHandover();
    window.location.href = APP_STORE_URL;
  };

  // A purchase happens outside this page, so nothing here would otherwise notice it. The queries opt
  // out of refetching on focus (see `createQueryClient`), which is right for every other case and
  // wrong for this one, so the balance is refreshed by hand on the way back from the app.
  useEffect(() => {
    if (!import.meta.env.SAFARI || !isBuyingInApp) return;

    const onVisibilityChange = () => {
      if (document.visibilityState !== 'visible') return;
      setIsBuyingInApp(false);
      void refetchUser();
      void refetchUsage();
      void refetchSubscription();
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => document.removeEventListener('visibilitychange', onVisibilityChange);
  }, [isBuyingInApp, refetchUser, refetchUsage, refetchSubscription]);

  return (
    <SettingsSection id="account" title={t('settings_account_title')}>

      {isLoading ? (
        <div className="flex flex-col gap-5 py-2" aria-busy="true">
          <div className="flex items-center gap-3">
            <Skeleton className="size-9 rounded-full" />
            <div className="flex flex-col gap-2">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-3 w-16" />
            </div>
          </div>
          <Skeleton className="h-3 w-60" />
        </div>
      ) : !isAuthenticated ? (
        <Button
          onClick={handleLoginClick}
          disabled={isWaitingAuth}
          aria-busy={isWaitingAuth}
          data-testid="account-sign-in"
          className="mt-2 self-start"
        >
          {isWaitingAuth ? <Spinner data-icon="inline-start" /> : <LogInIcon data-icon="inline-start" />}
          {t(isWaitingAuth ? 'settings_account_waiting_auth' : 'settings_account_sign_in')}
        </Button>
      ) : isAccountUnavailable ? (
        <div className="flex flex-col" data-testid="account-unavailable">
          <p className="py-2 type-body text-muted-foreground">{t('settings_account_unavailable')}</p>
          <Button variant="outline" size="sm" onClick={handleRetry} data-testid="account-retry" className="mb-3 self-start">
            {t('settings_account_retry')}
          </Button>


          <div className="flex flex-col items-start">
            <MenuRow
              icon={<LayoutGridIcon />}
              label={t('settings_account_dashboard')}
              href={websiteDashboardUrl()}
            />
            <MenuRow
              icon={<SettingsIcon />}
              label={t('settings_account_settings')}
              href={websiteAccountUrl()}
            />
            <MenuRow
              icon={<LogOutIcon />}
              label={t('settings_account_logout')}
              onClick={handleLogout}
            />
          </div>
        </div>

      ) : (
        <div className="flex flex-col">
          <IdentityRow href={profileUrl}>
            <div className="flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-muted">
              {userData?.avatar_url ? (
                <img src={userData.avatar_url} alt="" className="size-full object-cover" />
              ) : (
                <span aria-hidden="true" className="text-xs font-semibold text-muted-foreground">
                  {getInitials(userData?.full_name)}
                </span>
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p
                data-testid="account-identity-name"
                className="truncate text-sm font-semibold"
              >
                {userData?.full_name || t('settings_account_fallback_name')}
              </p>
              <p className="truncate type-caption text-muted-foreground">
                {userData?.active_plan_name || t('settings_account_default_plan')}
              </p>
            </div>
          </IdentityRow>
          {!isUsageError && (
            <>

              <div className="w-full max-w-60 py-2">
                {isUsageLoading ? (
                  <Skeleton className="h-3 w-full" />
                ) : (
                  <>
                    <UsageSummary>
                      <p className="mb-2 type-caption font-medium">
                        {t('settings_account_tokens_used', [
                          formatNumber(tokensUsed),
                          formatNumber(tokensLimit),
                        ])}
                      </p>
                      <Progress value={usedPercent} aria-label={t('settings_account_title')} />
                    </UsageSummary>
                    {isRestricted ? (
                      <span
                        aria-disabled="true"
                        className="mt-2 inline-block cursor-not-allowed type-caption font-medium text-muted-foreground"
                      >
                        {ctaLabel}
                      </span>
                    ) : (
                      <PurchaseCall
                        label={ctaLabel}
                        allowBundlePurchase={allowBundlePurchase}
                        onBuyInApp={() => void handleBuyTokens()}
                      />
                    )}
                  </>
                )}
              </div>
            </>
          )}


          <div className="flex flex-col items-start">
            <MenuRow
              icon={<LayoutGridIcon />}
              label={t('settings_account_dashboard')}
              href={websiteDashboardUrl()}
            />
            <MenuRow
              icon={<SettingsIcon />}
              label={t('settings_account_settings')}
              href={websiteAccountUrl()}
            />
            {/* Safari only. Apple's review guideline 5.1.1(v) requires an app that creates accounts to
                let users start deleting one from inside it, so the Safari build has to carry this row. */}
            {import.meta.env.SAFARI && (
              <MenuRow
                icon={<Trash2Icon />}
                label={t('settings_account_delete')}
                href={websiteAccountUrl({ deleteAccount: true })}
                title={t('settings_account_delete_title')}
              />
            )}
            <MenuRow
              icon={<LogOutIcon />}
              label={t('settings_account_logout')}
              onClick={handleLogout}
            />
          </div>

        </div>
      )}

    </SettingsSection>
  );
}
