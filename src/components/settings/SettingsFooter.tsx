import { browser } from 'wxt/browser';

import { getAppLocale, t } from '@/lib/i18n';

/** The website's pages on privacy, terms and contact, and the version, in one quiet line. */
export function SettingsFooter() {
  const base = `${import.meta.env.VITE_WEBSITE_URL || ''}/${getAppLocale()}`;

  return (
    <footer className="border-t">
      <div className="mx-auto flex w-full max-w-2xl flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-5 type-caption text-muted-foreground sm:px-6">
        <nav className="flex flex-wrap gap-x-5 gap-y-1">
          {(
            [
              ['privacy', t('settings_footer_privacy')],
              ['terms', t('settings_footer_terms')],
              ['contact', t('settings_footer_contact')],
            ] as const
          ).map(([page, label]) => (
            <a
              key={page}
              href={`${base}/${page}`}
              target="_blank"
              rel="noopener noreferrer"
              className="transition-colors hover:text-foreground"
            >
              {label}
            </a>
          ))}
        </nav>
        <p data-testid="settings-version">{t('settings_footer_version', browser.runtime.getManifest().version)}</p>
      </div>
    </footer>
  );
}
