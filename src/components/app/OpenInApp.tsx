import { useEffect, useState, type ReactNode } from 'react';

import { t, type MessageKey } from '@/lib/i18n';
import Logo from '@/assets/logo.svg?react';
import { Button } from '@/components/ui/button';

/** What each page is called here: why the app opens, and the way to stay. */
const WORDING: Record<'settings' | 'setup' | 'tokens', { body: MessageKey; stay: MessageKey }> = {
  settings: { body: 'open_in_app_settings_body', stay: 'open_in_app_settings_here' },
  setup: { body: 'open_in_app_setup_body', stay: 'open_in_app_setup_here' },
  tokens: { body: 'open_in_app_tokens_body', stay: 'open_in_app_settings_here' },
};

interface OpenInAppProps {
  /** Opens the app where it stands in for this page. Has to stay the same function. */
  open: () => void;
  /** Which page this stands in for, for its wording. */
  page: keyof typeof WORDING;
  /** The page itself, shown when the user asks to stay in Safari. */
  children: ReactNode;
}

/**
 * On Safari, the settings and the setup live in the Elhio app: this page opens the app at once, says so,
 * and offers the extension's own page as a way out in case the app link doesn't open.
 */
export function OpenInApp({ open, page, children }: OpenInAppProps) {
  const [stayHere, setStayHere] = useState(false);

  useEffect(() => {
    open();
  }, [open]);

  if (stayHere) return <>{children}</>;

  return (
    <div className="flex min-h-svh items-center justify-center px-6">
      <div className="flex w-full max-w-sm flex-col items-center gap-8 text-center">
        <Logo aria-hidden="true" className="size-12" />
        <div className="flex flex-col gap-2">
          <h1 className="type-title">{t('open_in_app_title')}</h1>
          <p className="type-body text-muted-foreground" data-testid="open-in-app-body">
            {t(WORDING[page].body)}
          </p>
        </div>
        <div className="flex w-full flex-col items-center gap-4">
          <Button className="w-full" onClick={open} data-testid="open-in-app">
            {t('open_in_app_button')}
          </Button>
          <Button variant="link" onClick={() => setStayHere(true)} data-testid="open-in-app-stay">
            {t(WORDING[page].stay)}
          </Button>
        </div>
      </div>
    </div>
  );
}
