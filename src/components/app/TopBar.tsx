import { cn } from 'cn';
import { browser } from 'wxt/browser';

import Logo from '@/assets/logo.svg?react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import type { useAccount } from '@/lib/account/useAccount';
import { t } from '@/lib/i18n';
import { websiteAuthUrl } from '@/lib/website/urls';
import { UserMenu } from './UserMenu';

/**
 * The website's top bar (web-app, src/components/layout/Navbar.tsx), for the popup and the settings: the
 * mark and the name, and at the end the user's menu, or the log-in without an account.
 *
 * @property titleId - Makes the name the page's title, with this id, where there is no other
 */
export function TopBar({
  account,
  titleId,
  className,
}: {
  account: ReturnType<typeof useAccount>;
  titleId?: string;
  className?: string;
}) {
  const Name = titleId ? 'h1' : 'p';

  return (
    <div className={cn('flex h-14 items-center justify-between px-4', className)}>
      <Name id={titleId} className="inline-flex items-center gap-3 type-wordmark">
        <Logo aria-hidden="true" className="size-[22px] shrink-0" />
        {t('popover_title')}
      </Name>
      {!account.isAuthenticated ? (
        <Button
          size="sm"
          data-testid="log-in"
          onClick={() => void browser.tabs.create({ url: websiteAuthUrl('login') })}
        >
          {t('settings_account_sign_in')}
        </Button>
      ) : account.isLoading ? (
        <Skeleton className="size-8 rounded-full" aria-hidden="true" />
      ) : (
        <UserMenu account={account} />
      )}
    </div>
  );
}
