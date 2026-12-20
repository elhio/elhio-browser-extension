import { useEffect, useState, type ReactNode } from 'react';

import { t } from '@/lib/i18n';
import Owl from '@/assets/owl.svg?react';
import { Button } from '@/components/ui/button';

interface OpenInAppProps {
  /** The app's link for this page (`APP_SETTINGS_URL` or `APP_SETUP_URL`). */
  url: string;
  /** Which page this stands in for, for its wording. */
  page: 'settings' | 'setup';
  /** The page itself, shown when the user asks to stay in Safari. */
  children: ReactNode;
}

/**
 * On Safari, the settings and the setup live in the Elhio app: this page opens the app at once, says so,
 * and offers the extension's own page as a way out in case the app link doesn't open.
 */
export function OpenInApp({ url, page, children }: OpenInAppProps) {
  const [stayHere, setStayHere] = useState(false);

  useEffect(() => {
    window.location.href = url;
  }, [url]);

  if (stayHere) return <>{children}</>;

  return (
    <div className="flex min-h-svh items-center justify-center px-6">
      <div className="flex w-full max-w-sm flex-col items-center gap-8 text-center">
        <Owl aria-hidden="true" className="size-16" />
        <div className="flex flex-col gap-2">
          <h1 className="type-title">{t('open_in_app_title')}</h1>
          <p className="type-body text-muted-foreground" data-testid="open-in-app-body">
            {t(page === 'settings' ? 'open_in_app_settings_body' : 'open_in_app_setup_body')}
          </p>
        </div>
        <div className="flex w-full flex-col items-center gap-4">
          <Button className="w-full" onClick={() => (window.location.href = url)} data-testid="open-in-app">
            {t('open_in_app_button')}
          </Button>
          <Button variant="link" onClick={() => setStayHere(true)} data-testid="open-in-app-stay">
            {t(page === 'settings' ? 'open_in_app_settings_here' : 'open_in_app_setup_here')}
          </Button>
        </div>
      </div>
    </div>
  );
}
