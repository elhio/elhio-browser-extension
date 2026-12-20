import { LayoutGridIcon, LogOutIcon, RotateCwIcon, SettingsIcon, Trash2Icon } from 'lucide-react';

import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Progress } from '@/components/ui/progress';
import { Skeleton } from '@/components/ui/skeleton';
import { buyTokensInApp } from '@/lib/account/buyTokensInApp';
import { describeUsage, initials } from '@/lib/account/describeAccount';
import type { useAccount } from '@/lib/account/useAccount';
import { endSession } from '@/lib/auth/session';
import { t } from '@/lib/i18n';
import { websiteAccountUrl, websiteBillingUrl, websiteDashboardUrl, websiteProfileUrl } from '@/lib/website/urls';

type Account = ReturnType<typeof useAccount>;

/** A picture that was there before is there at once; the initials wait, so they don't flash before it. */
const PICTURE_DELAY_MS = 400;

function UserAvatar({ name, src }: { name?: string; src?: string | null }) {
  return (
    <Avatar>
      <AvatarImage src={src || undefined} alt="" />
      <AvatarFallback delay={src ? PICTURE_DELAY_MS : undefined}>{initials(name)}</AvatarFallback>
    </Avatar>
  );
}

/** An item that opens a page of the website in a new tab. */
function LinkItem({ href, ...props }: { href: string } & React.ComponentProps<typeof DropdownMenuItem>) {
  return <DropdownMenuItem render={<a href={href} target="_blank" rel="noopener noreferrer" />} {...props} />;
}

/**
 * The website's user menu (web-app, src/components/layout/UserMenu.tsx): plan and tokens, the account's
 * pages and the log-out, behind the avatar.
 */
export function UserMenu({ account }: { account: Account }) {
  const { profile } = account;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger data-testid="user-menu" className="flex shrink-0 cursor-pointer rounded-full">
        <UserAvatar name={profile?.full_name} src={profile?.avatar_url} />
        <span className="sr-only">{t('popover_user_menu')}</span>
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" className="w-64">
        {profile ? (
          <>
            <DropdownMenuGroup>
              <LinkItem href={websiteProfileUrl(profile.name)} className="gap-3 py-2">
                <UserAvatar name={profile.full_name} src={profile.avatar_url} />
                <span className="flex min-w-0 flex-col leading-tight">
                  <span className="truncate font-medium" data-testid="user-menu-name">
                    {profile.full_name || t('settings_account_fallback_name')}
                  </span>
                  <span className="truncate text-xs text-muted-foreground">
                    {profile.active_plan_name || t('settings_account_default_plan')}
                  </span>
                </span>
              </LinkItem>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <Tokens account={account} />
          </>
        ) : (
          <DropdownMenuGroup>
            <p className="px-1.5 py-1 text-xs text-muted-foreground">{t('settings_account_unavailable')}</p>
            <DropdownMenuItem closeOnClick={false} onClick={account.refetch} data-testid="user-menu-retry">
              <RotateCwIcon />
              {t('settings_account_retry')}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
          </DropdownMenuGroup>
        )}

        <DropdownMenuGroup>
          <LinkItem href={websiteDashboardUrl()}>
            <LayoutGridIcon />
            {t('settings_account_dashboard')}
          </LinkItem>
          <LinkItem href={websiteAccountUrl()}>
            <SettingsIcon />
            {t('settings_account_settings')}
          </LinkItem>
          {/* Safari only. Apple's review guideline 5.1.1(v) requires an app that creates accounts to let users
              start deleting one from inside it. */}
          {import.meta.env.SAFARI && (
            <LinkItem href={websiteAccountUrl({ deleteAccount: true })} title={t('settings_account_delete_title')}>
              <Trash2Icon />
              {t('settings_account_delete')}
            </LinkItem>
          )}
          {/* Only the extension's own session: the website stays logged in */}
          <DropdownMenuItem onClick={() => void endSession()} data-testid="user-menu-log-out">
            <LogOutIcon />
            {t('settings_account_logout')}
          </DropdownMenuItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/**
 * The token count and the way to more of them.
 *
 * The Safari build may not link to a payment page (App Store review guideline 3.1.1(a)): there the count
 * is plain text, and tokens are bought in the app, or not at all when the plan has no bundles.
 */
function Tokens({ account }: { account: Account }) {
  if (account.isUsageUnavailable) return null;

  if (account.isUsageLoading) {
    return (
      <>
        <div className="flex flex-col gap-2 px-1.5 py-2" aria-busy="true">
          <Skeleton className="h-3.5 w-32" />
          <Skeleton className="h-1 w-full" />
        </div>
        <DropdownMenuSeparator />
      </>
    );
  }

  const tokens = describeUsage(account.usage);
  const count = (
    <>
      <span className="text-xs tabular-nums" data-testid="user-menu-tokens">
        {tokens.text}
      </span>
      <Progress value={tokens.percent} aria-label={tokens.text} />
    </>
  );
  const { allowBundlePurchase } = account;
  const label = t(allowBundlePurchase ? 'settings_account_buy_tokens' : 'settings_account_upgrade_plan');
  const isRestricted = account.profile?.is_restricted ?? false;

  return (
    <>
      <DropdownMenuGroup>
        {import.meta.env.SAFARI ? (
          <>
            <div className="flex flex-col gap-2 px-1.5 py-2">{count}</div>
            {allowBundlePurchase && (
              <DropdownMenuItem
                className="text-xs font-medium"
                disabled={isRestricted}
                onClick={() => void buyTokensInApp(account.refetch)}
              >
                {label}
              </DropdownMenuItem>
            )}
          </>
        ) : (
          <>
            <LinkItem href={websiteBillingUrl()} className="flex-col items-stretch gap-2 py-2">
              {count}
            </LinkItem>
            {isRestricted ? (
              <DropdownMenuItem className="text-xs font-medium" disabled>
                {label}
              </DropdownMenuItem>
            ) : (
              <LinkItem
                href={websiteBillingUrl({ bundle: allowBundlePurchase })}
                className="text-xs font-medium"
                data-testid="user-menu-buy-tokens"
              >
                {label}
              </LinkItem>
            )}
          </>
        )}
      </DropdownMenuGroup>
      <DropdownMenuSeparator />
    </>
  );
}
