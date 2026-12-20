import { Trash2Icon } from 'lucide-react';

import { SettingsRow, SettingsSection } from './SettingsSection';
import { Button } from '@/components/ui/button';
import { t } from '@/lib/i18n';
import { useSetting } from '@/lib/settings';

export function ExceptionSiteListCard() {
  const [sites, setSites] = useSetting('exceptionSites');

  return (
    <SettingsSection title={t('settings_exception_title')}>
      {sites.length === 0 ? (
        <p className="py-2 type-body text-muted-foreground">{t('settings_exception_empty')}</p>
      ) : (
        sites.map((site) => (
          <SettingsRow
            key={site}
            label={site}
            control={() => (
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={() => setSites(sites.filter((other) => other !== site))}
                aria-label={`${t('settings_exception_remove')} ${site}`}
                title={`${t('settings_exception_remove')} ${site}`}
              >
                <Trash2Icon />
              </Button>
            )}
          />
        ))
      )}
    </SettingsSection>
  );
}
