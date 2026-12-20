import { browser } from 'wxt/browser';
import type { ColorScheme } from '@/lib/toolbar/iconPaths';
import { lastColorScheme } from '@/lib/toolbar/toolbarIcon';

/** Routing id for telling the background whether the system is light or dark. */
export const COLOR_SCHEME_MESSAGE = 'COLOR_SCHEME';

/** A page's report of the system's colour scheme, for the toolbar icon. */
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
 * Tells the background whether the system is light or dark, so the toolbar icon can follow. Chrome's
 * background can't see it, so every page that can reports it: on opening only when it differs from the
 * last report, so that browsing doesn't wake the background, and whenever it changes. Not needed on
 * Firefox, which switches the icon by itself (`theme_icons`).
 */
export function reportColorScheme(): void {
  if (import.meta.env.FIREFOX) return;

  const dark = window.matchMedia('(prefers-color-scheme: dark)');
  const current = (): ColorScheme => (dark.matches ? 'dark' : 'light');
  const report = () => {
    // `sendMessage` throws, rather than rejecting, in a page whose extension was reloaded or updated.
    void (async () => {
      await browser.runtime.sendMessage({ type: COLOR_SCHEME_MESSAGE, scheme: current() } satisfies ColorSchemeReport);
    })().catch(() => {});
  };

  void lastColorScheme.getValue().then(
    (last) => last !== current() && report(),
    report
  );
  dark.addEventListener('change', report);
}
