import { useEffect, useState } from 'react';
import { cn } from 'cn';
import { browser } from 'wxt/browser';

import Logo from '@/assets/logo.svg?react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import type { useAccount } from '@/lib/account/useAccount';
import { t } from '@/lib/i18n';
import { websiteAuthUrl } from '@/lib/website/urls';

type Account = ReturnType<typeof useAccount>;
type UserMenuComponent = typeof import('./UserMenu').UserMenu;

/**
 * The user's menu brings Base UI's menu, about 45 KB that the page doesn't need for its first draw. It
 * loads from the start, beside the page's own reads, and is usually there by then.
 */
let loadedUserMenu: UserMenuComponent | undefined;
const userMenuLoaded = import('./UserMenu').then(({ UserMenu }) => (loadedUserMenu = UserMenu));

function AvatarPlaceholder() {
  return <Skeleton className="size-8 rounded-full" aria-hidden="true" />;
}

/** The user's menu once its code is there, a placeholder of the avatar's size until then. */
function DeferredUserMenu({ account }: { account: Account }) {
  const [UserMenu, setUserMenu] = useState(() => loadedUserMenu);

  useEffect(() => {
    if (UserMenu) return;
    let isOpen = true;
    void userMenuLoaded.then((loaded) => isOpen && setUserMenu(() => loaded));
    return () => {
      isOpen = false;
    };
  }, [UserMenu]);

  return UserMenu ? <UserMenu account={account} /> : <AvatarPlaceholder />;
}

/**
 * The website's top bar, for the popup and the settings: the mark and the name, and at the end the user's menu, or the log-in without an account.
 *
 * @property titleId - Makes the name the page's title, with this id, where there is no other
 */
export function TopBar({
  account,
  titleId,
  className,
}: {
  account: Account;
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
        <AvatarPlaceholder />
      ) : (
        <DeferredUserMenu account={account} />
      )}
    </div>
  );
}
