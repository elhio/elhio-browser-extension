import { useCallback, useEffect, useState } from 'react';
import { browser } from 'wxt/browser';

import { GET_TAB_STATS_MESSAGE, type TabStats } from '@/lib/messaging/tabStatsMessages';
import { websiteHost } from '@/lib/status/siteStatus';

/** The page's counts change while it loads, so the popup asks again this often. */
const ASK_EVERY_MS = 700;
/** A busy page may answer late. The popup opens without it rather than staying empty. */
const FIRST_ANSWER_MS = 200;

interface Answer {
  stats: TabStats | null;
  isSilent: boolean;
}

const NO_ANSWER_YET: Answer = { stats: null, isSilent: false };

async function ask(tabId: number): Promise<Answer> {
  const stats = (await browser.tabs
    .sendMessage(tabId, { type: GET_TAB_STATS_MESSAGE })
    .catch(() => undefined)) as TabStats | undefined;
  if (stats) return { stats, isSilent: false };

  // While a page loads, its content script may not be there yet
  const tab = await browser.tabs.get(tabId).catch(() => undefined);
  return { stats: null, isSilent: tab?.status === 'complete' };
}

/**
 * The website in the active tab, with its counts kept up to date while the popup is open.
 *
 * @returns `null` until the tab is known and had the chance to answer, so that nothing has to be
 *   shown that changes a moment later
 */
export function useActiveSite() {
  const [tab, setTab] = useState<{ id?: number; host: string | null } | null>(null);
  const [answer, setAnswer] = useState<Answer | null>(null);

  useEffect(() => {
    let isOpen = true;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const keepAsking = async (tabId: number) => {
      const next = await ask(tabId);
      if (!isOpen) return;
      setAnswer(next);
      timer = setTimeout(() => void keepAsking(tabId), ASK_EVERY_MS);
    };

    void browser.tabs
      .query({ active: true, currentWindow: true })
      .catch(() => [])
      .then(([active]) => {
        if (!isOpen) return;
        const host = websiteHost(active?.url);
        setTab({ id: active?.id, host });
        if (host === null || active?.id === undefined) {
          setAnswer(NO_ANSWER_YET);
          return;
        }
        void keepAsking(active.id);
        setTimeout(() => isOpen && setAnswer((current) => current ?? NO_ANSWER_YET), FIRST_ANSWER_MS);
      });

    return () => {
      isOpen = false;
      clearTimeout(timer);
    };
  }, []);

  const tabId = tab?.id;
  const reload = useCallback(() => {
    if (tabId === undefined) return;
    setAnswer(NO_ANSWER_YET);
    void browser.tabs.reload(tabId);
  }, [tabId]);

  return tab && answer ? { host: tab.host, ...answer, reload } : null;
}
