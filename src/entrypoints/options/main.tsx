import React from 'react';
import ReactDOM from 'react-dom/client';
import { QueryClientProvider } from '@tanstack/react-query';

import '@/assets/pages.css';
import { getAppLocale, t } from '@/lib/i18n';
import { createQueryClient } from '@/lib/queryClient';
import { reportColorScheme } from '@/lib/messaging/colorSchemeMessages';
import OptionsApp from './OptionsApp';

document.title = t('page_title_settings');
document.documentElement.lang = getAppLocale();
reportColorScheme();

const queryClient = createQueryClient();

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <OptionsApp />
    </QueryClientProvider>
  </React.StrictMode>
);