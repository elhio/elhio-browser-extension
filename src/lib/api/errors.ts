/**
 * An error carrying the HTTP status that produced it.
 *
 * Some endpoints answer a perfectly ordinary state with a non-2xx status — `/users/me/subscription`
 * returns 404 for anyone on the free plan — so a caller has to be able to tell that apart from a
 * genuine failure. Callers that only care about the message can keep catching `Error`.
 *
 * `retryAfter` is the wait, in seconds, an answer names in `Retry-After`: what is left of a rate
 * limit's window (429), or when an API that can't take the request now expects to (503). It is
 * `undefined` when the answer names none.
 */
export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly retryAfter?: number
  ) {
    super(message);
    this.name = 'ApiError';
  }
}
