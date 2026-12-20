/** Opens the settings page for the app's token store (`OptionsApp.tsx`), from where the app can't be opened. */
export const BUY_TOKENS_HASH = '#tokens';

/**
 * Opens the container app on its token store (Safari only, where payment belongs to the app).
 *
 * StoreKit will not present a payment sheet from the extension's native handler, which has no window to
 * anchor one to. So the session is handed over first and the app is launched second: awaiting is what
 * puts them in that order. Navigating to the app's scheme hands off without unloading the page.
 *
 * The purchase happens outside this page, so nothing here would notice it by itself.
 *
 * Imported on demand inside the build guard, so none of it reaches the Chrome or Firefox bundles.
 *
 * @param onReturn - Called once, when the user comes back to the page
 */
export async function buyTokensInApp(onReturn?: () => void): Promise<void> {
  if (!import.meta.env.SAFARI) return;

  if (onReturn) {
    const notice = () => {
      if (document.visibilityState !== 'visible') return;
      document.removeEventListener('visibilitychange', notice);
      onReturn();
    };
    document.addEventListener('visibilitychange', notice);
  }

  const [{ requestStoreHandover }, { APP_STORE_URL }] = await Promise.all([
    import('@/lib/messaging/storeHandover'),
    import('@/lib/native/nativeApplication'),
  ]);

  await requestStoreHandover();
  window.location.href = APP_STORE_URL;
}
