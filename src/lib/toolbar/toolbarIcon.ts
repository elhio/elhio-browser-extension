import { browser } from 'wxt/browser';
import { storage } from 'wxt/utils/storage';
import { toolbarIconPaths, type ColorScheme } from './iconPaths';

/** What a page last reported, so the right icon is back before the first page opens after a restart. */
export const lastColorScheme = storage.defineItem<ColorScheme | null>('local:lastColorScheme', {
  fallback: null
});

/**
 * What the button shows while the browser runs. The browser keeps the icon over the background's
 * restarts, so a background that wakes up for a message doesn't set it again.
 */
const shownColorScheme = storage.defineItem<ColorScheme | null>('session:shownColorScheme', {
  fallback: null
});

/** What the button shows since this background started. Every open tab reports a change; one is enough. */
let shown: ColorScheme | undefined;

/** Shows the toolbar icon for a light or dark toolbar, as the website's tab icon does. */
export async function showToolbarIcon(scheme: ColorScheme): Promise<void> {
  if (shown === scheme) return;
  const known = shown;
  shown = scheme;

  try {
    if (known === undefined && (await shownColorScheme.getValue().catch(() => null)) === scheme) return;
    const button = browser.action ?? browser.browserAction;
    await button.setIcon({ path: toolbarIconPaths(scheme) });
    await lastColorScheme.setValue(scheme);
    await shownColorScheme.setValue(scheme).catch(() => {});
  } catch (error) {
    shown = undefined;
    console.warn('[Elhio] Could not change the toolbar icon:', error);
  }
}

/** Puts back the icon of the last report: the browser forgets it when it closes. */
export async function restoreToolbarIcon(): Promise<void> {
  const scheme = await lastColorScheme.getValue();
  // A page may have reported while the value was read, and knows better.
  if (scheme && !shown) await showToolbarIcon(scheme);
}
