import { browser } from 'wxt/browser';

import { describeReactionError } from '@/lib/verification/errors';

/** Routing id for submitting a feedback reaction (handled in the background). */
export const SUBMIT_REACTION_MESSAGE = 'SUBMIT_REACTION';

export interface SubmitReactionRequest {
  type: typeof SUBMIT_REACTION_MESSAGE;
  predictionId: string;
  targetId: string;
  isPositive: boolean;
  keyValue: number | null;
  description: string | null;
}

/** Type guard for {@link SubmitReactionRequest}. */
export function isSubmitReactionRequest(message: unknown): message is SubmitReactionRequest {
  return (
    typeof message === 'object' &&
    message !== null &&
    (message as Record<string, unknown>).type === SUBMIT_REACTION_MESSAGE &&
    typeof (message as Record<string, unknown>).predictionId === 'string'
  );
}

/**
 * What became of feedback: saved, or why not. `alreadyGiven` means the API already has feedback on this
 * target (409), which it takes only once.
 */
export type SubmitReactionResponse =
  | { success: true }
  | { success: false; error: string; alreadyGiven: boolean };

export interface SubmitReactionPayload {
  predictionId: string;
  targetId: string;
  isPositive: boolean;
  keyValue?: number | null;
  description?: string | null;
}

/** Asks the background to submit a feedback reaction and resolves with what became of it; never rejects. */
export async function submitReaction(payload: SubmitReactionPayload): Promise<SubmitReactionResponse> {
  try {
    return (await browser.runtime.sendMessage({
      type: SUBMIT_REACTION_MESSAGE,
      predictionId: payload.predictionId,
      targetId: payload.targetId,
      isPositive: payload.isPositive,
      keyValue: payload.keyValue ?? null,
      description: payload.description ?? null,
    } satisfies SubmitReactionRequest)) as SubmitReactionResponse;
  } catch (error) {
    return { success: false, ...describeReactionError(error) };
  }
}
