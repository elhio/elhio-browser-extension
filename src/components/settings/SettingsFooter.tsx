import { getAppLocale, t } from '@/lib/i18n';

/**
 * Legal footer for the settings page: a muted tagline over Privacy / Terms / Contact links.
 *
 * Links are locale-aware and point at the marketing site, following the same
 * `${VITE_WEBSITE_URL}/${locale}/...` convention the account links use.
 */
export function SettingsFooter() {
  const base = import.meta.env.VITE_WEBSITE_URL || '';
  const locale = getAppLocale();

  const links: { key: 'privacy' | 'terms' | 'contact'; label: string }[] = [
    { key: 'privacy', label: t('settings_footer_privacy') },
    { key: 'terms', label: t('settings_footer_terms') },
    { key: 'contact', label: t('settings_footer_contact') },
  ];

  return (
    <footer className="flex flex-col gap-1 border-t pt-6 type-caption text-muted-foreground">
      <nav className="flex flex-wrap gap-x-4 gap-y-1">
        {links.map(({ key, label }) => (
          <a
            key={key}
            href={`${base}/${locale}/${key}`}
            target="_blank"
            rel="noopener noreferrer"
            className="underline underline-offset-4 hover:decoration-2"
          >
            {label}
          </a>
        ))}
      </nav>
      <p>{t('settings_footer_tagline')}</p>
    </footer>
  );
}
