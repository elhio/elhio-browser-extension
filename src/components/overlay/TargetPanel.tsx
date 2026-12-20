import { CircleAlertIcon } from 'lucide-react';

import { t, type MessageKey } from '@/lib/i18n';
import type { DetectionCategory } from '@/lib/detection';
import { resolveTargetView } from '@/lib/overlay/targetView';
import type { OverlayEntry, OverlaySettings } from '@/lib/overlay/store';
import { ErrorNote } from './ErrorNote';
import { ScoreRing } from './ScoreRing';
import { PANEL_ID, TAB_LABEL_KEYS, tabId } from './targetLabels';

interface TargetPanelProps {
  category: DetectionCategory;
  entry: OverlayEntry;
  settings: OverlaySettings;
}

/** The active tab's result: its score as a ring, the verdict, and the closer check's explanation. */
export function TargetPanel({ category, entry, settings }: TargetPanelProps) {
  return (
    <div id={PANEL_ID} role="tabpanel" aria-labelledby={tabId(category)} className="flex flex-col gap-3 p-4">
      <Result category={category} entry={entry} settings={settings} />
      {entry.verify.state === 'error' && <ErrorNote>{entry.verify.error || t('badge_error_verify')}</ErrorNote>}
    </div>
  );
}

/** What a closer check still needs, beside the button that leads there. */
function missingKey(entry: OverlayEntry, settings: OverlaySettings): MessageKey | null {
  if (entry.verify.state !== 'idle') return null;
  if (!settings.token) return 'menu_note_login';
  return settings.verificatorSpace ? null : 'menu_note_space';
}

function Result({ category, entry, settings }: TargetPanelProps) {
  if (entry.status === 'processing') {
    return (
      <div className="flex items-center gap-3" aria-busy="true">
        <div className="size-10 shrink-0 animate-pulse rounded-full bg-muted" />
        <div className="flex flex-1 flex-col gap-2">
          <div className="h-3 w-3/4 animate-pulse rounded-sm bg-muted" />
          <div className="h-3 w-1/2 animate-pulse rounded-sm bg-muted" />
        </div>
      </div>
    );
  }

  if (entry.status === 'error') {
    return (
      <p className="flex gap-2 type-body">
        <CircleAlertIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-destructive" />
        {entry.errorMessage || t('badge_error_analyze')}
      </p>
    );
  }

  const view = resolveTargetView(category, entry);
  const missing = missingKey(entry, settings);

  return (
    // Announced when a closer check has finished
    <div aria-live="polite" className="flex flex-col gap-3">
      <div className="flex items-center gap-3">
        <ScoreRing score={view.score} verdict={view.verdict} label={t(TAB_LABEL_KEYS[category])} busy={view.pending} />
        <div className="min-w-0 flex-1">
          <p className="type-subheading font-semibold text-balance">
            {view.pending ? t('menu_action_verifying') : view.label}
          </p>
          {missing && <p className="type-caption text-muted-foreground">{t(missing)}</p>}
        </div>
      </div>
      {!view.pending && view.description && <p className="type-body">{view.description}</p>}
    </div>
  );
}
