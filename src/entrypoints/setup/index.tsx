import React from 'react';
import ReactDOM from 'react-dom/client';
import { QueryClientProvider } from '@tanstack/react-query';

import '@/assets/pages.css';
import { getAppLocale, t } from '@/lib/i18n';
import { createQueryClient } from '@/lib/queryClient';
import { closeSetupTab } from '@/lib/setup/closeSetupTab';
import { reportColorScheme } from '@/lib/messaging/colorSchemeMessages';
import OnboardingWizard from '@/components/setup/OnboardingWizard';
import { OpenInApp } from '@/components/app/OpenInApp';
import { APP_SETUP_URL } from '@/lib/native/nativeApplication';

const openSetupInApp = () => {
  window.location.href = APP_SETUP_URL;
};

document.title = t('page_title_setup');
document.documentElement.lang = getAppLocale();
reportColorScheme();

const queryClient = createQueryClient();

const wizard = <OnboardingWizard onClose={() => void closeSetupTab()} />;

const root = document.getElementById('root');

if (root) {
  ReactDOM.createRoot(root).render(
    <React.StrictMode>
      <QueryClientProvider client={queryClient}>
        {import.meta.env.SAFARI ? (
          // On Safari, setup happens in the Elhio app.
          <OpenInApp open={openSetupInApp} page="setup">
            {wizard}
          </OpenInApp>
        ) : (
          wizard
        )}
      </QueryClientProvider>
    </React.StrictMode>
  );
}