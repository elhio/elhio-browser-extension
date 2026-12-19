/** Where the feedback is: being written, on its way, saved, or refused. */
export type FeedbackStatus =
  | { state: 'editing' }
  | { state: 'sending' }
  | { state: 'sent'; mediaKept: boolean }
  | { state: 'failed'; error: string; alreadyGiven: boolean };

/** Nothing is left to do in the form: the feedback is saved, or the result already had some. */
export function isFeedbackSettled(status: FeedbackStatus): boolean {
  return status.state === 'sent' || (status.state === 'failed' && status.alreadyGiven);
}
