import { getAccessToken, refreshSession } from '@/lib/auth/session';
import { getAppLocale, t } from '@/lib/i18n';
import { delay } from '@/lib/net/delay';
import { clearSession } from '@/lib/settings/store';
import { ApiError } from './errors';

export { ApiError } from './errors';

interface RequestOptions {
  method?: 'GET' | 'POST';
  body?: unknown;
  params?: Record<string, string>;
}

/**
 * Extracts a human-readable error message from a failed API response, preferring
 * FastAPI's `{ detail }` payload so messages like "File exceeds the limit" surface.
 */
async function extractErrorMessage(response: Response): Promise<string> {
  try {
    const data = await response.json();
    const detail = (data as { detail?: unknown })?.detail;
    if (typeof detail === 'string' && detail.trim()) return detail;
  } catch {
    // no / non-JSON body
  }
  return `API Error: ${response.status} ${response.statusText}`;
}

/**
 * The longest `Retry-After`, in seconds, that a request waits out by itself: the 10 s window of the
 * API's burst limit on the prediction routes. A longer wait is thrown to the caller as `retryAfter`.
 */
const WAIT_OUT_SECONDS = 10;

/** The seconds a refusal asks to wait (`Retry-After`), or `undefined` when it names none. */
function retryAfterOf(response: Response): number | undefined {
  const seconds = Number(response.headers.get('retry-after'));
  return Number.isFinite(seconds) && seconds > 0 ? Math.ceil(seconds) : undefined;
}

/**
 * The seconds to wait before sending the request again, for a 429 or 503 that names them in
 * `Retry-After`. The API refuses both before doing anything, so sending again repeats nothing.
 * `undefined` otherwise: without a wait, a 429 is a quota's, and a 503 may not be the API's own.
 */
function refusedForNow(response: Response): number | undefined {
  if (response.status !== 429 && response.status !== 503) return undefined;
  return retryAfterOf(response);
}

/**
 * Makes an authenticated request to the application's external API, attaching a fresh access token
 * and the current UI locale (`lang`) to every call.
 *
 * A 429 or 503 whose `Retry-After` is at most {@link WAIT_OUT_SECONDS} is waited out once and the
 * request sent again; a second refusal, or a longer wait, is thrown with its `retryAfter`.
 *
 * A 401 means the access token was refused before it ran out (a rotated signing key, a revoked
 * session), so the session is renewed once and the request sent again. Only when that fails too is
 * the session over.
 *
 * @template T - The expected type of the parsed JSON response (`undefined` for 204)
 * @throws {ApiError} If the server returns a non-2xx status (the server's `detail` message is used
 *   when present, `status` carries the code and `retryAfter` the wait it names, if any), or 401 when
 *   there is no session or it could not be renewed, in which case it has been cleared. A network
 *   failure still throws a plain `Error` from `fetch`.
 */
async function request<T>(endpoint: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, params = {} } = options;
  const baseUrl = import.meta.env.VITE_API_URL || '';
  const locale = getAppLocale();

  const url = new URL(`${baseUrl}${endpoint}`);
  url.searchParams.append('lang', locale);
  for (const [key, value] of Object.entries(params)) {
    url.searchParams.append(key, value);
  }

  const send = (token: string) =>
    fetch(url.toString(), {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });

  let token = await getAccessToken();
  let response = await send(token);
  const wait = refusedForNow(response);
  if (wait !== undefined && wait <= WAIT_OUT_SECONDS) {
    await delay(wait * 1000);
    // The access token may have run out over the wait.
    token = await getAccessToken();
    response = await send(token);
  }
  if (response.status === 401) {
    response = await send(await refreshSession(token));
  }

  if (response.status === 401) {
    await clearSession();
    throw new ApiError(t('auth_error_session_expired'), 401);
  }

  if (!response.ok) {
    throw new ApiError(await extractErrorMessage(response), response.status, retryAfterOf(response));
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return response.json();
}

/**
 * Authenticated HTTP GET request. See {@link request}.
 *
 * @param endpoint - The relative API route (e.g., '/api/v1/users/me')
 * @param params - Optional query parameters
 */
export async function fetchWithAuth<T>(
  endpoint: string,
  params: Record<string, string> = {}
): Promise<T> {
  return request<T>(endpoint, { params });
}

/**
 * Authenticated HTTP POST request with an optional JSON body. See {@link request}.
 *
 * @param endpoint - The relative API route (e.g., '/api/v1/predictions')
 * @param body - Optional payload serialized as JSON
 * @param params - Optional query parameters
 */
export async function postWithAuth<T>(
  endpoint: string,
  body?: unknown,
  params: Record<string, string> = {}
): Promise<T> {
  return request<T>(endpoint, { method: 'POST', body, params });
}
