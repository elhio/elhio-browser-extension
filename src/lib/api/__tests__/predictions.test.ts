import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';

import { pollDelay, runImageVerification } from '../predictions';
import { jsonResponse, seedSignedIn } from '@/test-utils/session';

vi.mock('@/lib/i18n', () => ({ t: (key: string) => key, getAppLocale: () => 'en' }));

const SCORE = {
  target: { id: 't1', name: 'AI-Generated', description: 'Detect AI' },
  score: 92,
  label: 'Strong signs',
  description: null,
};
const INPUT = { spaceId: 'space-1', userId: 'u1', blob: new Blob(['x'], { type: 'image/png' }) };

type Answer = (() => Response) | undefined;

/** Answers every step of a check, with `overrides` for the steps a test is about. */
function stubApi(overrides: { create?: Answer; upload?: Answer; confirm?: Answer; status?: Answer; detail?: Answer } = {}) {
  const fetchMock = vi.fn(async (input: string | URL | Request) => {
    const { pathname, hostname } = new URL(String(input), 'http://api.test');
    if (hostname === 'storage.test') return overrides.upload?.() ?? jsonResponse(204, null);
    if (pathname.endsWith('/confirm')) return overrides.confirm?.() ?? jsonResponse(200, {});
    if (pathname.endsWith('/status')) return overrides.status?.() ?? jsonResponse(200, { id: 'p1', status: 'completed' });
    if (pathname.endsWith('/predictions/p1')) {
      return overrides.detail?.() ?? jsonResponse(200, { id: 'p1', status: 'completed', scores: [SCORE] });
    }
    return (
      overrides.create?.() ??
      jsonResponse(201, { id: 'p1', status: 'pending_upload', upload_data: { url: 'http://storage.test/', fields: {} } })
    );
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

describe('pollDelay', () => {
  it('starts quickly and backs off to 5 seconds, as the website does', () => {
    expect([1, 2, 3, 4].map(pollDelay)).toEqual([300, 450, 675, 1012.5]);
    expect(pollDelay(50)).toBe(5000);
  });
});

describe('runImageVerification', () => {
  beforeEach(async () => {
    fakeBrowser.reset();
    vi.stubEnv('VITE_API_URL', 'http://api.test');
    await seedSignedIn();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('answers the prediction’s scores', async () => {
    stubApi();
    await expect(runImageVerification(INPUT)).resolves.toEqual({ predictionId: 'p1', scores: [SCORE] });
  });

  it('doesn’t read the legacy result', async () => {
    stubApi({
      detail: () =>
        jsonResponse(200, { id: 'p1', status: 'completed', scores: [], result_payload: { results: [{ score: 1 }] } }),
    });
    await expect(runImageVerification(INPUT)).rejects.toMatchObject({ reason: 'failed' });
  });

  it.each([
    ['the storage refuses the upload', { upload: () => jsonResponse(403, {}) }, 'upload'],
    ['the upload never arrived', { confirm: () => jsonResponse(400, {}) }, 'upload'],
    ['the upload expired', { confirm: () => jsonResponse(410, {}) }, 'upload'],
    ['the check failed', { status: () => jsonResponse(200, { id: 'p1', status: 'failed' }) }, 'failed'],
    ['the prediction is gone', { detail: () => jsonResponse(404, {}) }, 'failed'],
  ])('names the reason when %s', async (_case, overrides, reason) => {
    stubApi(overrides);
    await expect(runImageVerification(INPUT)).rejects.toMatchObject({ name: 'VerificationError', reason });
  });

  it('passes on a refusal at the start as it is', async () => {
    stubApi({ create: () => jsonResponse(402, { detail: 'no tokens' }) });
    await expect(runImageVerification(INPUT)).rejects.toMatchObject({ name: 'ApiError', status: 402 });
  });

  it('refuses a file the API doesn’t take without asking it', async () => {
    const fetchMock = stubApi();
    const blob = new Blob(['x'], { type: 'image/svg+xml' });
    await expect(runImageVerification({ ...INPUT, blob })).rejects.toMatchObject({ reason: 'unsupportedMedia' });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('gives up after two minutes', async () => {
    vi.useFakeTimers();
    await seedSignedIn();
    stubApi({ status: () => jsonResponse(200, { id: 'p1', status: 'processing' }) });

    const outcome = expect(runImageVerification(INPUT)).rejects.toMatchObject({ reason: 'timeout' });
    await vi.advanceTimersByTimeAsync(126_000);
    await outcome;
  });
});
