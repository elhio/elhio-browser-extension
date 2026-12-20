import { CircleAlertIcon } from 'lucide-react';

import { t } from '@/lib/i18n';
import type { DetectionCategory } from '@/lib/detection';
import { resolveTargetView } from '@/lib/overlay/targetView';
import type { OverlayEntry } from '@/lib/overlay/store';
import { ScoreRing } from './ScoreRing';
import { PANEL_ID, TAB_LABEL_KEYS, tabId } from './targetLabels';

interface TargetPanelProps {
  category: DetectionCategory;
  entry: OverlayEntry;
}

/** The active tab's result: its score as a ring, the verdict, and the closer check's explanation. */
export function TargetPanel({ category, entry }: TargetPanelProps) {
  return (
    <div id={PANEL_ID} role="tabpanel" aria-labelledby={tabId(category)} className="p-4">
      <Result category={category} entry={entry} />
    </div>
  );
}

function Result({ category, entry }: TargetPanelProps) {
  if (entry.status === 'processing') {
    return (
      <div className="flex items-center gap-3.5" aria-busy="true">
        <div className="size-12 shrink-0 animate-pulse rounded-full bg-muted" />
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

  return (
    <div className="flex gap-3.5">
      <ScoreRing score={view.score} verdict={view.verdict} label={t(TAB_LABEL_KEYS[category])} busy={view.pending} />
      {/* Announced when a closer check has finished */}
      <div aria-live="polite" className="flex min-w-0 flex-1 flex-col justify-center gap-1">
        <p className="type-subheading font-semibold">{view.pending ? t('menu_action_verifying') : view.label}</p>
        {!view.pending && view.description && (
          <p className="type-caption text-muted-foreground">{view.description}</p>
        )}
      </div>
    </div>
  );
}
