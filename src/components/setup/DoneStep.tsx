import { useEffect, useRef } from 'react';

import { Button } from '@/components/ui/button';
import { t } from '@/lib/i18n';

/** Confirms the finished setup. Everything is saved by now, so closing the tab loses nothing. */
export function DoneStep({ onStart }: { onStart: () => void }) {
  const title = useRef<HTMLHeadingElement>(null);

  // So a screen reader says it at once, as on the website's page for a finished course.
  useEffect(() => title.current?.focus(), []);

  return (
    <>
      <div className="flex flex-col gap-3">
        <h1 ref={title} tabIndex={-1} className="type-display outline-none">
          {t('setup_done_heading')}
        </h1>
        <p className="type-lead text-balance text-muted-foreground">{t('setup_done_body')}</p>
      </div>
      <Button onClick={onStart} data-testid="wizard-start">
        {t('setup_done_button')}
      </Button>
    </>
  );
}
