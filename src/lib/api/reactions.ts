import { postWithAuth } from './client';

export interface CreateReactionInput {
  predictionId: string;
  targetId: string;
  /** true = "marked correct", false = "marked incorrect". */
  isPositive: boolean;
  /** The selected "expected result" reaction key, if the user picked one. */
  keyValue?: number | null;
  /** Optional free-text feedback. */
  description?: string | null;
}

/** Response of `POST /reactions` (only the field the extension uses). */
export interface ReactionPublic {
  /** Whether the result's files are kept for the feedback: false when they were gone already. */
  media_kept: boolean;
}

/**
 * Submits a feedback reaction for one target's verification result.
 * The backend allows only one reaction per prediction and target, and answers 409 to a second.
 */
export function createReaction(input: CreateReactionInput): Promise<ReactionPublic> {
  return postWithAuth<ReactionPublic>('/api/v1/reactions', {
    prediction_id: input.predictionId,
    target_id: input.targetId,
    is_positive: input.isPositive,
    key_value: input.keyValue ?? null,
    description: input.description ?? null,
  });
}
