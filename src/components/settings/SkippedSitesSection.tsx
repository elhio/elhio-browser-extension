import { useId, useState, type FormEvent } from 'react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { t } from '@/lib/i18n';
import { readSite, skipSite, unskipSite } from '@/lib/settings/skippedSites';
import { ActionRow, SettingsSection } from './SettingsSection';

/**
 * The websites Elhio leaves alone.
 *
 * One that is taken off the list keeps its row until the page is closed, so that a wrong click can be undone
 * in the same place.
 */
export function SkippedSitesSection({
  sites,
  onChange,
}: {
  sites: string[];
  onChange: (sites: string[]) => void;
}) {
  const [rows, setRows] = useState(sites);
  const added = sites.filter((site) => !rows.includes(site));
  if (added.length > 0) setRows([...rows, ...added]);

  return (
    <SettingsSection title={t('settings_skipped_title')} description={t('settings_skipped_desc')}>
      {rows.map((site) => {
        const isOnList = sites.includes(site);
        const action = t(isOnList ? 'settings_skipped_remove' : 'settings_skipped_undo');

        return (
          <ActionRow
            key={site}
            action={
              // One button for both, so the keyboard stays where it is
              <Button
                variant="ghost"
                size="sm"
                className="-mr-2.5"
                aria-label={`${action}: ${site}`}
                data-testid={`settings-site-${site}`}
                onClick={() =>
                  onChange(
                    isOnList ? unskipSite(sites, site) : rows.filter((other) => other === site || sites.includes(other))
                  )
                }
              >
                {action}
              </Button>
            }
          >
            <span aria-live="polite" className={isOnList ? undefined : 'text-muted-foreground'}>
              {isOnList ? site : t('settings_skipped_removed', site)}
            </span>
          </ActionRow>
        );
      })}
      <SkipForm onSkip={(site) => onChange(skipSite(sites, site))} />
    </SettingsSection>
  );
}

function SkipForm({ onSkip }: { onSkip: (site: string) => void }) {
  const errorId = useId();
  const [input, setInput] = useState('');
  const [isInvalid, setIsInvalid] = useState(false);

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const site = readSite(input);
    setIsInvalid(site === null);
    if (site === null) return;
    onSkip(site);
    setInput('');
  };

  return (
    <form className="flex items-start gap-2 pt-2" noValidate onSubmit={handleSubmit}>
      <div className="flex flex-1 flex-col gap-1.5 sm:max-w-80">
        <Input
          aria-label={t('settings_skipped_input')}
          placeholder={t('settings_skipped_placeholder')}
          value={input}
          onChange={(event) => {
            setInput(event.target.value);
            setIsInvalid(false);
          }}
          inputMode="url"
          autoCapitalize="none"
          autoCorrect="off"
          autoComplete="off"
          spellCheck={false}
          aria-invalid={isInvalid || undefined}
          aria-describedby={isInvalid ? errorId : undefined}
          data-testid="settings-skip-input"
        />
        {isInvalid && (
          <p id={errorId} role="alert" className="text-sm text-destructive">
            {t('settings_skipped_invalid')}
          </p>
        )}
      </div>
      <Button type="submit" variant="outline" data-testid="settings-skip-add">
        {t('settings_skipped_add')}
      </Button>
    </form>
  );
}
