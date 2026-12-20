import { browser } from 'wxt/browser';
import type { ColorScheme } from '@/lib/toolbar/iconPaths';

/** Routing id for telling the background whether the system is light or dark. */
export const COLOR_SCHEME_MESSAGE = 'COLOR_SCHEME';

export interface ColorSchemeReport {
  type: typeof COLOR_SCHEME_MESSAGE;
  scheme: ColorScheme;
}

/** Type guard for {@link ColorSchemeReport}. */
export function isColorSchemeReport(message: unknown): message is ColorSchemeReport {
  if (typeof message !== 'object' || message === null) return false;
  const { type, scheme } = message as Record<string, unknown>;
  return type === COLOR_SCHEME_MESSAGE && (scheme === 'light' || scheme === 'dark');
}

/**
 * Tells the background whether the system is light or dark, now and whenever it changes, so the toolbar
 * icon can follow. Chrome's background can't see it, so every page that can reports it. Not needed on
 * Firefox, which switches the icon by itself (`theme_icons`).
 */
export function reportColorScheme(): void {
  if (import.meta.env.FIREFOX) return;

  const dark = window.matchMedia('(prefers-color-scheme: dark)');
  const report = () => {
    // `sendMessage` throws, rather than rejecting, in a page whose extension was reloaded or updated.
    void (async () => {
      await browser.runtime.sendMessage({
        type: COLOR_SCHEME_MESSAGE,
        scheme: dark.matches ? 'dark' : 'light'
      } satisfies ColorSchemeReport);
    })().catch(() => {});
  };

  report();
  dark.addEventListener('change', report);
}
