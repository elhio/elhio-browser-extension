import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';

const setIcon = vi.fn(async () => {});

/** A background that has just started, with nothing remembered but what is in the storage. */
async function freshBackground() {
  vi.resetModules();
  return import('../toolbarIcon');
}

describe('the toolbar icon', () => {
  beforeEach(() => {
    fakeBrowser.reset();
    setIcon.mockReset().mockResolvedValue(undefined);
    (fakeBrowser as unknown as { action: unknown }).action = { setIcon };
  });

  it('is the black mark on light and the white one on dark', async () => {
    const { showToolbarIcon } = await freshBackground();

    await showToolbarIcon('light');
    await showToolbarIcon('dark');

    expect(setIcon).toHaveBeenNthCalledWith(1, {
      path: expect.objectContaining({ 16: '/toolbar/light-16.png' })
    });
    expect(setIcon).toHaveBeenNthCalledWith(2, {
      path: expect.objectContaining({ 16: '/toolbar/dark-16.png' })
    });
  });

  it('is set once when every open tab reports the same change', async () => {
    const { showToolbarIcon } = await freshBackground();

    await Promise.all([showToolbarIcon('dark'), showToolbarIcon('dark'), showToolbarIcon('dark')]);

    expect(setIcon).toHaveBeenCalledTimes(1);
  });

  it('comes back after a restart, before any page reports', async () => {
    await (await freshBackground()).showToolbarIcon('dark');
    setIcon.mockClear();
    // The browser forgets the icon, and the session storage with it
    await fakeBrowser.storage.session.clear();

    await (await freshBackground()).restoreToolbarIcon();

    expect(setIcon).toHaveBeenCalledWith({
      path: expect.objectContaining({ 16: '/toolbar/dark-16.png' })
    });
  });

  it('is left alone when no page has reported yet', async () => {
    await (await freshBackground()).restoreToolbarIcon();

    expect(setIcon).not.toHaveBeenCalled();
  });

  it('is tried again after the browser refused it', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    setIcon.mockRejectedValueOnce(new Error('no'));
    const { showToolbarIcon } = await freshBackground();

    await showToolbarIcon('dark');
    await showToolbarIcon('dark');

    expect(setIcon).toHaveBeenCalledTimes(2);
  });
});
