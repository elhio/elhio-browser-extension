import { useRef, type KeyboardEvent } from 'react';
import { cn } from 'cn';

import { t } from '@/lib/i18n';
import type { DetectionCategory } from '@/lib/detection';
import { CloseButton } from './CloseButton';
import { PANEL_ID, TAB_LABEL_KEYS, tabId } from './targetLabels';

interface TargetTabsProps {
  tabs: DetectionCategory[];
  active: DetectionCategory;
  onSelect: (category: DetectionCategory) => void;
  onClose: () => void;
}

/** The menu's header: a tab per target, moved through with the arrow keys, and the close button. */
export function TargetTabs({ tabs, active, onSelect, onClose }: TargetTabsProps) {
  const listRef = useRef<HTMLDivElement>(null);

  const handleKeyDown = (event: KeyboardEvent) => {
    const at = tabs.indexOf(active);
    const next = {
      ArrowRight: (at + 1) % tabs.length,
      ArrowLeft: (at - 1 + tabs.length) % tabs.length,
      Home: 0,
      End: tabs.length - 1,
    }[event.key];
    if (next === undefined) return;

    event.preventDefault();
    onSelect(tabs[next]!);
    listRef.current?.querySelectorAll<HTMLElement>('[role="tab"]')[next]?.focus();
  };

  return (
    <div className="flex items-center gap-1 border-b pr-1.5 pl-2">
      <div
        ref={listRef}
        role="tablist"
        onKeyDown={handleKeyDown}
        className="flex min-w-0 flex-1 overflow-x-auto py-1 [scrollbar-width:none]"
      >
        {tabs.map((tab) => {
          const isActive = tab === active;
          return (
            <button
              key={tab}
              id={tabId(tab)}
              type="button"
              role="tab"
              aria-selected={isActive}
              aria-controls={PANEL_ID}
              tabIndex={isActive ? 0 : -1}
              onClick={() => onSelect(tab)}
              className={cn(
                'relative shrink-0 cursor-pointer rounded-md px-2 py-2 text-sm font-medium whitespace-nowrap transition-colors',
                isActive
                  ? 'text-foreground after:absolute after:inset-x-2 after:-bottom-1 after:h-0.5 after:bg-foreground'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              {t(TAB_LABEL_KEYS[tab])}
            </button>
          );
        })}
      </div>
      <CloseButton onClick={onClose} />
    </div>
  );
}
