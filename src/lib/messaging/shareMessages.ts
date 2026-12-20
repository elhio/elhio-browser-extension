import { browser } from 'wxt/browser';

import { describeShareError } from '@/lib/verification/errors';

/** Routing id for creating a shareable result link (handled in the background). */
export const CREATE_SHARE_MESSAGE = 'CREATE_SHARE';

export interface CreateShareRequest {
  type: typeof CREATE_SHARE_MESSAGE;
  predictionId: string;
  targetId: string;
  /** Days the link stays valid (1-7). */
  expiresIn: number;
}

/** Type guard for {@link CreateShareRequest}. */
export function isCreateShareRequest(message: unknown): message is CreateShareRequest {
  return (
    typeof message === 'object' &&
    message !== null &&
    (message as Record<string, unknown>).type === CREATE_SHARE_MESSAGE &&
    typeof (message as Record<string, unknown>).predictionId === 'string'
  );
}

/** The link that was made, or why none was. */
export type CreateShareResponse =
  | { success: true; shareUrl: string }
  | { success: false; error: string };

/** Asks the background to create a share link and resolves with its URL, or an error; never rejects. */
export async function requestShare(payload: {
  predictionId: string;
  targetId: string;
  expiresIn: number;
}): Promise<CreateShareResponse> {
  try {
    return (await browser.runtime.sendMessage({
      type: CREATE_SHARE_MESSAGE,
      predictionId: payload.predictionId,
      targetId: payload.targetId,
      expiresIn: payload.expiresIn,
    } satisfies CreateShareRequest)) as CreateShareResponse;
  } catch (error) {
    return { success: false, error: describeShareError(error) };
  }
}
