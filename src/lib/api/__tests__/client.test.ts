import { afterEach, describe, it, expect, beforeEach, vi } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';

import { fetchWithAuth } from '../client';
import { settings } from '@/lib/settings/store';
import {
  ACCESS_TOKEN,
  jsonResponse,
  refreshed,
  respondWith,
  seedSignedIn,
} from '@/test-utils/session';

// `browser.i18n` isn't part of the fake browser: messages come back as their keys
vi.mock('@/lib/i18n', () => ({ t: (key: string) => key, getAppLocale: () => 'en' }));

describe('request auth handling', () => {
  beforeEach(async () => {
    fakeBrowser.reset();
    await seedSignedIn();
  });

  // A 401 that survives a renewal is the one status that unambiguously means "this session is over":
  // the refresh token was refused too
  it('clears the stored session on a 401 the renewal cannot fix', async () => {
    vi.stubGlobal('fetch', respondWith(401, { detail: 'Could not validate credentials' }));

    await expect(fetchWithAuth('/api/v1/users/me')).rejects.toThrow();

    const after = await settings.getValue();
    expect(after.token).toBeNull();
    expect(after.refreshToken).toBeNull();
    expect(after.isLoggedIn).toBe(false);
    expect(after.verificatorSpace).toBeNull();
  });

  // The access token can be refused before it runs out (a rotated signing key): renew once, retry
  it('renews the session once on a 401 and sends the request again', async () => {
    const next = refreshed();
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse(401, { detail: 'Could not validate credentials' }))
      .mockResolvedValueOnce(jsonResponse(200, next))
      .mockResolvedValueOnce(jsonResponse(200, { id: 'u1' }));
    vi.stubGlobal('fetch', fetchMock);

    await expect(fetchWithAuth('/api/v1/users/me')).resolves.toEqual({ id: 'u1' });

    expect(fetchMock).toHaveBeenCalledTimes(3);
    const retried = fetchMock.mock.calls[2]![1] as RequestInit;
    expect((retried.headers as Record<string, string>).Authorization).toBe(
      `Bearer ${next.access_token}`
    );
    expect((await settings.getValue()).refreshToken).toBe('rt_second');
  });

  it('renews an access token about to run out before sending the request', async () => {
    await seedSignedIn({}, 30_000);
    const next = refreshed();
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse(200, next))
      .mockResolvedValueOnce(jsonResponse(200, { id: 'u1' }));
    vi.stubGlobal('fetch', fetchMock);

    await fetchWithAuth('/api/v1/users/me');

    expect(String(fetchMock.mock.calls[0]![0])).toContain('/api/v1/auth/refresh');
    const sent = fetchMock.mock.calls[1]![1] as RequestInit;
    expect((sent.headers as Record<string, string>).Authorization).toBe(
      `Bearer ${next.access_token}`
    );
  });

  it('refuses without a session, without calling the API', async () => {
    await settings.setValue({ ...(await settings.getValue()), refreshToken: null });
    const fetchMock = respondWith(200, {});
    vi.stubGlobal('fetch', fetchMock);

    await expect(fetchWithAuth('/api/v1/users/me')).rejects.toMatchObject({ status: 401 });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  // A missing space returns 404 and a rate limit returns 429 — neither says anything about the
  // session, and signing the user out over one would be a bug.
  it.each([400, 403, 404, 429, 500])('keeps the session on %i', async (status) => {
    vi.stubGlobal('fetch', respondWith(status));

    await expect(fetchWithAuth('/api/v1/spaces/missing')).rejects.toThrow();

    expect((await settings.getValue()).token).toBe(ACCESS_TOKEN);
  });

  // Absorbed from the session-clearing tests: what gets cleared, and what must not be.
  it('leaves unrelated preferences alone when clearing', async () => {
    await seedSignedIn({
      targets: { aiGenerated: false, violent: true, explicit: false },
      exceptionSites: ['example.com'],
    });
    vi.stubGlobal('fetch', respondWith(401));

    await expect(fetchWithAuth('/api/v1/users/me')).rejects.toThrow();

    const after = await settings.getValue();
    expect(after.targets).toEqual({ aiGenerated: false, violent: true, explicit: false });
    expect(after.hasCompletedSetup).toBe(true);
    expect(after.exceptionSites).toEqual(['example.com']);
  });

  it('keeps the session on success', async () => {
    vi.stubGlobal('fetch', respondWith(200, { id: 'u1' }));

    await expect(fetchWithAuth('/api/v1/users/me')).resolves.toEqual({ id: 'u1' });

    expect((await settings.getValue()).token).toBe(ACCESS_TOKEN);
  });
});

/** The API's refusal of a request for now, with the wait it names, if any. */
function refusal(status: number, retryAfter?: number): Response {
  return new Response(JSON.stringify({ detail: 'refused for now' }), {
    status,
    headers: {
      'Content-Type': 'application/json',
      ...(retryAfter === undefined ? {} : { 'Retry-After': String(retryAfter) }),
    },
  });
}

describe('a refusal for now', () => {
  beforeEach(async () => {
    fakeBrowser.reset();
    vi.useFakeTimers();
    await seedSignedIn();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  // A rate limit names what is left of its window, a busy API when it can take the request: both
  // refuse before anything is done, so the request is simply sent again
  it.each([[429], [503]])('waits out the short wait a %i names, and sends the request again', async (status) => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(refusal(status, 3))
      .mockResolvedValueOnce(jsonResponse(200, { id: 'u1' }));
    vi.stubGlobal('fetch', fetchMock);

    const answered = fetchWithAuth('/api/v1/users/me');
    await vi.advanceTimersByTimeAsync(2_900);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(200);

    await expect(answered).resolves.toEqual({ id: 'u1' });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('passes on a refusal that comes again, with the wait it names', async () => {
    const fetchMock = vi.fn().mockImplementation(async () => refusal(429, 3));
    vi.stubGlobal('fetch', fetchMock);

    const outcome = expect(fetchWithAuth('/api/v1/users/me')).rejects.toMatchObject({
      name: 'ApiError',
      status: 429,
      retryAfter: 3,
    });
    await vi.advanceTimersByTimeAsync(3_100);
    await outcome;

    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  // A minute's window is not waited out behind the user's back: the caller words it
  it('doesn’t wait out a long wait', async () => {
    const fetchMock = vi.fn().mockImplementation(async () => refusal(429, 45));
    vi.stubGlobal('fetch', fetchMock);

    await expect(fetchWithAuth('/api/v1/users/me')).rejects.toMatchObject({ status: 429, retryAfter: 45 });

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  // Without a wait a 503 may come from anywhere on the way, and a 429 is no rate limit's
  it.each([[429], [503]])('sends a %i that names no wait only once', async (status) => {
    const fetchMock = vi.fn().mockImplementation(async () => refusal(status));
    vi.stubGlobal('fetch', fetchMock);

    const error = await fetchWithAuth('/api/v1/users/me').catch((caught: unknown) => caught);

    expect(error).toMatchObject({ status });
    expect((error as { retryAfter?: number }).retryAfter).toBeUndefined();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
