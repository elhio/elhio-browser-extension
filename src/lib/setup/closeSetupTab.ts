import { browser } from 'wxt/browser';

/**
 * Closes the tab the setup runs in. When it is the window's only tab, an empty one opens first: the browser
 * would otherwise close the whole window with it.
 */
export async function closeSetupTab(): Promise<void> {
  const tab = await browser.tabs.getCurrent();
  if (tab?.id == null) {
    window.close();
    return;
  }

  const { windowId } = tab;
  const tabs = await browser.tabs.query({ windowId });
  if (tabs.length === 1) await browser.tabs.create({ windowId });

  await browser.tabs.remove(tab.id);
}
