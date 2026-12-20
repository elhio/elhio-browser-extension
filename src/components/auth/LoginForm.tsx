import { useState, useEffect, useCallback } from 'react';
import { browser } from 'wxt/browser';

import { t } from '@/lib/i18n';
import { websiteAuthUrl } from '@/lib/website/urls';
import { isTokenReceived } from '@/lib/messaging/sessionMessages';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { SetupStep } from '@/components/setup/SetupStep';

interface LoginFormProps {
  onSuccess: (token: string) => void;
  onSkip: () => void;
}

export function LoginForm({ onSuccess, onSkip }: LoginFormProps) {
  const [isWaiting, setIsWaiting] = useState(false);

  const loginUrl = websiteAuthUrl('login');
  const signupUrl = websiteAuthUrl('signup');

  const focusWizard = useCallback(async () => {
    const wizardTab = await browser.tabs.getCurrent().catch(() => undefined);
    if (wizardTab?.id != null) {
      await browser.tabs.update(wizardTab.id, { active: true }).catch(console.error);
    }
  }, []);

  useEffect(() => {
    const handleMessage = (message: unknown) => {
      if (isTokenReceived(message)) {
        void focusWizard();
        onSuccess(message.token);
      }
    };

    browser.runtime.onMessage.addListener(handleMessage);

    return () => {
      browser.runtime.onMessage.removeListener(handleMessage);
    };
  }, [onSuccess, focusWizard]);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;

    if (isWaiting) {
      timer = setTimeout(() => {
        setIsWaiting(false);
      }, 10000);
    }

    return () => {
      if (timer) clearTimeout(timer);
    };
  }, [isWaiting]);

  const handleExternalAuth = async (targetUrl: string) => {
    setIsWaiting(true);

    await browser.tabs.create({ url: targetUrl, active: true });
  };

  return (
    <SetupStep title={t('login_heading')} description={t('login_subheading')}>
      <div className="flex flex-col gap-6">
        <div className="flex flex-col gap-3">
          <Button
            onClick={() => handleExternalAuth(loginUrl)}
            disabled={isWaiting}
            aria-busy={isWaiting}
            data-testid="login-website"
          >
            {isWaiting && <Spinner data-icon="inline-start" />}
            {t('login_btn_website')}
          </Button>
          <Button variant="outline" onClick={onSkip} disabled={isWaiting} data-testid="login-skip">
            {t('login_btn_skip')}
          </Button>
        </div>
        <p className="text-sm leading-normal text-muted-foreground" data-testid="login-signup">
          {t('login_no_account')}{' '}
          <Button
            variant="link"
            onClick={() => handleExternalAuth(signupUrl)}
            disabled={isWaiting}
            className="inline h-auto border-0 p-0"
          >
            {t('login_register_link')}
          </Button>
        </p>
      </div>
    </SetupStep>
  );
}
