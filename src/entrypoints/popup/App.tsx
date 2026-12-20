import { useEffect, useId, useState, type ReactNode } from 'react';
import { browser } from 'wxt/browser';
import { ListPlusIcon, SettingsIcon } from 'lucide-react';

import Owl from '@/assets/owl.svg?react';
import { settings, type DetectionAction, type Settings } from '@/lib/settings';
import { t } from '@/lib/i18n';
import type { DetectionCategory, TargetsState } from '@/lib/detection';
import { GET_TAB_STATS_MESSAGE, type TabStats } from '@/lib/messaging/tabStatsMessages';
import { APP_SYNC_MESSAGE, type AppSyncRequest } from '@/lib/messaging/appSync';
import { AnimatedCount } from '@/components/ui/AnimatedCount';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';

function App() {
  const [isActive, setIsActive] = useState<boolean | null>(null);
  const [targets, setTargets] = useState<TargetsState>({ aiGenerated: true, violent: true, explicit: true });
  const [detectionAction, setDetectionAction] = useState<DetectionAction>('blur');
  const [useDetectorLocalModel, setUseDetectorLocalModel] = useState(false);
  const [exceptionSites, setExceptionSites] = useState<string[]>([]);

  const [currentHost, setCurrentHost] = useState<string | null>(null);
  const [stats, setStats] = useState<TabStats | null>(null);
  const [setupComplete, setSetupComplete] = useState<boolean | null>(null);

  // On Safari, take a change made in the container app before showing the settings; the watcher
  // below shows it as soon as it lands.
  useEffect(() => {
    if (!import.meta.env.SAFARI) return;
    browser.runtime.sendMessage({ type: APP_SYNC_MESSAGE } satisfies AppSyncRequest).catch(() => {});
  }, []);

  // Before showing anything, decide whether onboarding is done. If not, the extension isn't usable yet:
  // hand off to the wizard tab (the same `/setup.html` the background auto-opens). Opening it as the
  // active tab pulls focus away, which dismisses the popup on its own — the same thing the "Settings"
  // button below relies on. We deliberately do NOT call `window.close()`: on macOS Safari the popover is
  // anchored to the originating tab, and closing it programmatically makes Safari restore that tab,
  // flashing the wizard for a split second and snapping back to the previous page.
  useEffect(() => {
    let isMounted = true;
    settings.getValue().then((res) => {
      if (!isMounted) return;
      if (!res.hasCompletedSetup) {
        void browser.tabs.create({ url: browser.runtime.getURL('/setup.html') });
        return;
      }
      setSetupComplete(true);
    });
    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    // Don't spin up settings watchers or stats polling until setup is confirmed complete — otherwise
    // they'd start on a popup that's about to redirect and close.
    if (setupComplete !== true) return;

    let isMounted = true;
    let statsInterval: ReturnType<typeof setInterval> | undefined;

    settings.getValue().then((res) => {
      if (!isMounted) return;
      setIsActive(res.isActive);
      setTargets(res.targets);
      setDetectionAction(res.detectionAction || 'mark');
      setUseDetectorLocalModel(res.useDetectorLocalModel || false);
      setExceptionSites(res.exceptionSites || []);
    });

    const unwatch = settings.watch((newSettings) => {
      if (!newSettings || !isMounted) return;
      setIsActive(newSettings.isActive);
      setTargets(newSettings.targets);
      setDetectionAction(newSettings.detectionAction || 'mark');
      setUseDetectorLocalModel(newSettings.useDetectorLocalModel || false);
      setExceptionSites(newSettings.exceptionSites || []);
    });

    browser.tabs.query({ active: true, currentWindow: true }).then(([tab]) => {
      if (tab?.url) {
        try {
          const urlObj = new URL(tab.url);
          // Only whitelist actual web pages (ignore chrome://, about:, etc.)
          if (['http:', 'https:'].includes(urlObj.protocol)) {
            setCurrentHost(urlObj.hostname);

            // Poll the page's content script for its scan counts while the popup is open. Restricted
            // pages and not-yet-injected scripts simply reject, leaving the note hidden.
            const tabId = tab.id;
            if (tabId !== undefined) {
              const poll = () => {
                browser.tabs
                  .sendMessage(tabId, { type: GET_TAB_STATS_MESSAGE })
                  .then((res) => {
                    if (isMounted && res) setStats(res as TabStats);
                  })
                  .catch(() => {});
              };
              poll();
              statsInterval = setInterval(poll, 700);
            }
          }
        } catch {
          setCurrentHost(null);
        }
      }
    });

    return () => {
      isMounted = false;
      unwatch();
      if (statsInterval) clearInterval(statsInterval);
    };
  }, [setupComplete]);

  const update = async (change: Partial<Settings>) => {
    await settings.setValue({ ...(await settings.getValue()), ...change });
  };

  const handleToggleStatus = (next: boolean) => {
    setIsActive(next);
    void update({ isActive: next });
  };

  const handleSetTargets = (chosen: DetectionCategory[]) => {
    // Something has to be left to look for
    if (chosen.length === 0) return;
    const next: TargetsState = {
      aiGenerated: chosen.includes('aiGenerated'),
      violent: chosen.includes('violent'),
      explicit: chosen.includes('explicit'),
    };
    setTargets(next);
    void update({ targets: next });
  };

  const handleSetAction = (action: DetectionAction) => {
    setDetectionAction(action);
    void update({ detectionAction: action });
  };

  const handleSetDetectors = (chosen: string[]) => {
    const next = chosen.includes('lens');
    setUseDetectorLocalModel(next);
    void update({ useDetectorLocalModel: next });
  };

  const handleAddHost = () => {
    if (!currentHost || exceptionSites.includes(currentHost)) return;
    const next = [...exceptionSites, currentHost];
    setExceptionSites(next);
    void update({ exceptionSites: next });
  };

  const targetOptions: { id: DetectionCategory; label: string }[] = [
    { id: 'aiGenerated', label: t('popover_target_ai') },
    { id: 'violent', label: t('popover_target_violent') },
    { id: 'explicit', label: t('popover_target_nsfw') },
  ];
  const actionOptions: { id: DetectionAction; label: string }[] = [
    { id: 'mark', label: t('settings_action_mark_label') },
    { id: 'blur', label: t('popover_handling_blur') },
    { id: 'hide', label: t('popover_handling_hide') },
  ];
  const detectorOptions = [
    { id: 'metadata', label: t('popover_detection_metadata') },
    { id: 'lens', label: t('popover_detection_lens') },
  ];

  /** The first choice by name, and how many more there are. */
  const summarize = (options: { id: string; label: string }[], chosen: string[]) => {
    const [first, ...rest] = options.filter(({ id }) => chosen.includes(id));
    if (!first) return t('popover_targets_none');
    return rest.length > 0 ? `${first.label} +${rest.length} ${t('popover_more')}` : first.label;
  };

  // While setup status is unknown, or when it's incomplete (we're redirecting to the wizard and about to
  // close), render nothing so the full popup UI never flashes.
  if (setupComplete !== true) return null;

  const currentHostSkipped = currentHost !== null && exceptionSites.includes(currentHost);

  return (
    <div className="w-90">
      <header className="flex items-center gap-2.5 p-4">
        <Owl aria-hidden="true" className="size-8" />
        <div className="flex flex-1 flex-col">
          <h1 id="popup-title" className="type-subheading">
            {t('popover_title')}
          </h1>
          <span id="popup-status" className="type-caption text-muted-foreground">
            {isActive !== null && t(isActive ? 'popover_on' : 'popover_off')}
          </span>
        </div>
        <Switch
          checked={isActive ?? false}
          disabled={isActive === null}
          onCheckedChange={handleToggleStatus}
          aria-labelledby="popup-title"
          data-testid="popup-status-toggle"
        />
      </header>

      {stats && (
        <dl className="mx-4 mb-4 grid grid-cols-2 border-y py-3">
          {(
            [
              ['popover_checked', stats.checked],
              ['popover_flagged', stats.flagged],
            ] as const
          ).map(([label, value]) => (
            <div key={label} className="flex flex-col-reverse">
              <dt className="type-caption text-muted-foreground">{t(label)}</dt>
              <dd className="type-title">
                <AnimatedCount value={value} />
              </dd>
            </div>
          ))}
        </dl>
      )}

      <main className="flex flex-col gap-3 px-4 pb-4">
        <Setting label={t('popover_targets_label')}>
          {(labelledBy) => (
            <Select
              multiple
              value={targetOptions.filter(({ id }) => targets[id]).map(({ id }) => id)}
              onValueChange={handleSetTargets}
            >
              <SelectTrigger className="w-full" aria-labelledby={labelledBy}>
                <SelectValue>{(chosen: string[]) => summarize(targetOptions, chosen)}</SelectValue>
              </SelectTrigger>
              <Options options={targetOptions} />
            </Select>
          )}
        </Setting>

        <Setting label={t('popover_handling_label')}>
          {(labelledBy) => (
            <Select
              value={detectionAction}
              onValueChange={(value) => value && handleSetAction(value)}
            >
              <SelectTrigger className="w-full" aria-labelledby={labelledBy} data-testid="popup-handling-summary">
                <SelectValue>{(chosen: string) => summarize(actionOptions, [chosen])}</SelectValue>
              </SelectTrigger>
              <Options options={actionOptions} testId="popup-action" />
            </Select>
          )}
        </Setting>

        <Setting label={t('popover_detection_label')}>
          {(labelledBy) => (
            <Select
              multiple
              value={useDetectorLocalModel ? ['metadata', 'lens'] : ['metadata']}
              onValueChange={handleSetDetectors}
            >
              <SelectTrigger className="w-full" aria-labelledby={labelledBy}>
                <SelectValue>{(chosen: string[]) => summarize(detectorOptions, chosen)}</SelectValue>
              </SelectTrigger>
              {/* Metadata is always read */}
              <Options options={detectorOptions} disabled="metadata" />
            </Select>
          )}
        </Setting>
      </main>

      {/* On iOS the popup is a full-screen sheet, and the last block sits at its bottom (popup/style.css) */}
      <footer className="flex flex-col items-start border-t px-1.5 py-2">
        <Button variant="ghost" onClick={handleAddHost} disabled={!currentHost || currentHostSkipped}>
          <ListPlusIcon data-icon="inline-start" />
          {t('popover_add_exception')}
        </Button>
        <Button
          variant="ghost"
          data-testid="popup-open-settings"
          onClick={() => void browser.tabs.create({ url: browser.runtime.getURL('/options.html') })}
        >
          <SettingsIcon data-icon="inline-start" />
          {t('popover_settings')}
        </Button>
      </footer>
    </div>
  );
}

function Setting({ label, children }: { label: string; children: (labelledBy: string) => ReactNode }) {
  const id = useId();

  return (
    <div className="flex flex-col gap-1.5">
      <span id={id} className="text-sm font-medium">
        {label}
      </span>
      {children(id)}
    </div>
  );
}

function Options({
  options,
  disabled,
  testId,
}: {
  options: { id: string; label: string }[];
  /** The one that can't be changed. */
  disabled?: string;
  testId?: string;
}) {
  return (
    <SelectContent alignItemWithTrigger={false}>
      <SelectGroup>
        {options.map(({ id, label }) => (
          <SelectItem key={id} value={id} disabled={id === disabled} data-testid={testId && `${testId}-${id}`}>
            {label}
          </SelectItem>
        ))}
      </SelectGroup>
    </SelectContent>
  );
}

export default App;
