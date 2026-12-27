import { delay } from '@/lib/net/delay';
import { VerificationError, type VerifyFailure } from '@/lib/verification/errors';
import { fetchWithAuth, postWithAuth } from './client';
import { ApiError } from './errors';

/** Media MIME types the backend accepts */
export type MediaType =
  | 'image/jpeg'
  | 'image/png'
  | 'image/webp'
  | 'image/gif'
  | 'image/heic'
  | 'video/mp4'
  | 'video/webm'
  | 'video/quicktime';

const SUPPORTED_MEDIA_TYPES: readonly MediaType[] = [
  'image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/heic',
  'video/mp4', 'video/webm', 'video/quicktime',
];

/** Lifecycle status of a prediction */
export type PredictionStatus = 'pending_upload' | 'processing' | 'completed' | 'failed' | 'canceled';

/** S3 presigned POST descriptor returned when a prediction is created. */
export interface PresignedUploadData {
  url: string;
  fields: Record<string, string>;
}

/** Response of `POST /predictions/` — the created prediction plus its upload target. */
export interface PredictionCreateResponse {
  id: string;
  status: PredictionStatus;
  upload_data: PresignedUploadData;
}

/** Response of `GET /predictions/{id}/status`. */
export interface PredictionStatusResponse {
  id: string;
  status: PredictionStatus;
}

/**
 * One target's score, its texts in the request's language.
 *
 * @property target - The target the score is for
 * @property score - Between 0 and 100
 * @property label - The predictor's verdict on the target
 * @property description - The predictor's explanation of the verdict, if it gives one
 */
export interface PredictionScorePublic {
  target: { id: string; name: string; description: string };
  score: number;
  label: string;
  description: string | null;
}

/** Response of `GET /predictions/{id}` (only the fields the extension uses). */
export interface PredictionDetailPublic {
  id: string;
  status: PredictionStatus;
  /** One score per target; none until the prediction is completed. */
  scores: PredictionScorePublic[];
}

export interface CreatePredictionInput {
  spaceId: string;
  userId: string;
  mediaType: MediaType;
  mediaSize: number;
  /**
   * The image's dimensions, when they could be read. The API reserves tokens from them, and refuses
   * an image whose long side has no price (413) before anything is uploaded
   */
  width?: number;
  height?: number;
}

/** Creates a prediction for the given space/user and returns its presigned upload target. */
export function createPrediction(input: CreatePredictionInput): Promise<PredictionCreateResponse> {
  return postWithAuth<PredictionCreateResponse>('/api/v1/predictions', {
    space_id: input.spaceId,
    user_id: input.userId,
    media_type: input.mediaType,
    media_size: input.mediaSize,
    ...(input.width && input.height ? { width: input.width, height: input.height } : {}),
  });
}

/**
 * Reads an image's dimensions without drawing it, or `undefined` when it can't be decoded here
 * (an HEIC image, for one), in which case the prediction is created without them.
 */
export async function readImageDimensions(
  blob: Blob
): Promise<{ width: number; height: number } | undefined> {
  if (typeof createImageBitmap !== 'function') return undefined;
  try {
    const bitmap = await createImageBitmap(blob);
    const dimensions = { width: bitmap.width, height: bitmap.height };
    bitmap.close();
    return dimensions.width > 0 && dimensions.height > 0 ? dimensions : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Uploads the media bytes to the S3 presigned POST target.
 *
 * @throws {VerificationError} `upload` when the storage refuses them or can't be reached
 */
export async function uploadMedia(presigned: PresignedUploadData, blob: Blob): Promise<void> {
  const form = new FormData();
  // The presigned policy fields (including Content-Type) must come first; the file last.
  for (const [key, value] of Object.entries(presigned.fields)) {
    form.append(key, value);
  }
  form.append('file', blob);

  let response: Response;
  try {
    response = await fetch(presigned.url, { method: 'POST', body: form });
  } catch (error) {
    throw new VerificationError('upload', { cause: error });
  }
  if (!response.ok) {
    throw new VerificationError('upload', { cause: `${response.status} ${response.statusText}` });
  }
}

/** Confirms that the media was uploaded, moving the prediction into processing. */
export function confirmUpload(predictionId: string): Promise<unknown> {
  return postWithAuth(`/api/v1/predictions/${predictionId}/confirm`);
}

/** Reads the lightweight status of a prediction. */
export function getPredictionStatus(predictionId: string): Promise<PredictionStatusResponse> {
  return fetchWithAuth<PredictionStatusResponse>(`/api/v1/predictions/${predictionId}/status`);
}

/** Reads the full prediction, including its `scores` once completed. */
export function getPrediction(predictionId: string): Promise<PredictionDetailPublic> {
  return fetchWithAuth<PredictionDetailPublic>(`/api/v1/predictions/${predictionId}`);
}

/** How long the status is polled at most. */
const POLL_LIMIT_MS = 120_000;

/**
 * How long after the `polls`th read of the status the next one comes, as on the website: 300 ms after
 * the first, since most results are ready within a second, then backing off to every 5 s.
 */
export const pollDelay = (polls: number): number =>
  Math.min(300 * 1.5 ** Math.max(polls - 1, 0), 5000);

/** Names the reason of an API error whose status would be read wrongly at this step of a check. */
async function namingErrors<T>(
  step: Promise<T>,
  reasons: Partial<Record<number, VerifyFailure>>
): Promise<T> {
  try {
    return await step;
  } catch (error) {
    const reason = error instanceof ApiError ? reasons[error.status] : undefined;
    throw reason ? new VerificationError(reason, { cause: error }) : error;
  }
}

/**
 * Reads a prediction's status. A 429, or a 503 that names a wait, refused only the read: the check
 * runs on, and is paid for, so it isn't thrown and the poll reads again.
 *
 * @returns The status, or for such a refusal none and the wait it names, if any (`retryAfter`)
 */
async function readStatus(
  predictionId: string
): Promise<{ status: PredictionStatus | undefined; retryAfter?: number }> {
  try {
    return { status: (await getPredictionStatus(predictionId)).status };
  } catch (error) {
    if (
      error instanceof ApiError &&
      (error.status === 429 || (error.status === 503 && error.retryAfter !== undefined))
    ) {
      return { status: undefined, retryAfter: error.retryAfter };
    }
    throw error;
  }
}

/**
 * Polls a prediction's status until it completes, or throws on failure/timeout. After a refused read
 * the next one waits the `Retry-After` it names, else the usual {@link pollDelay}; no wait runs past
 * {@link POLL_LIMIT_MS}.
 */
async function pollPredictionUntilDone(predictionId: string): Promise<void> {
  const deadline = Date.now() + POLL_LIMIT_MS;

  for (let polls = 1; Date.now() < deadline; polls++) {
    const { status, retryAfter } = await readStatus(predictionId);
    if (status === 'completed') return;
    if (status === 'failed' || status === 'canceled') {
      throw new VerificationError('failed', { cause: status });
    }
    const wait = retryAfter === undefined ? pollDelay(polls) : retryAfter * 1000;
    await delay(Math.min(wait, Math.max(deadline - Date.now(), 0)));
  }

  throw new VerificationError('timeout');
}

export interface RunImageVerificationInput {
  spaceId: string;
  userId: string;
  blob: Blob;
}

export interface ImageVerificationResult {
  predictionId: string;
  scores: PredictionScorePublic[];
}

/**
 * Runs the full external verification lifecycle for one image:
 * create prediction → upload media → confirm → poll until done → fetch the result.
 *
 * @throws {VerificationError} with the reason, where a step knows it better than the status tells, or
 *   the {@link ApiError} of a refusal. `describeVerifyError` words both
 */
export async function runImageVerification(
  { spaceId, userId, blob }: RunImageVerificationInput
): Promise<ImageVerificationResult> {
  const mediaType = blob.type as MediaType;
  if (!SUPPORTED_MEDIA_TYPES.includes(mediaType)) {
    throw new VerificationError('unsupportedMedia');
  }

  const prediction = await createPrediction({
    spaceId,
    userId,
    mediaType,
    mediaSize: blob.size,
    ...(await readImageDimensions(blob)),
  });

  await uploadMedia(prediction.upload_data, blob);
  // Refused here, the upload never arrived whole or has expired
  await namingErrors(confirmUpload(prediction.id), { 400: 'upload', 404: 'upload', 410: 'upload' });
  await namingErrors(pollPredictionUntilDone(prediction.id), { 404: 'failed' });

  const { scores } = await namingErrors(getPrediction(prediction.id), { 404: 'failed' });
  if (!scores?.length) throw new VerificationError('failed');
  return { predictionId: prediction.id, scores };
}

/** Descriptor of a created share link (only the fields the extension uses). */
export interface PredictionSharePublic {
  id: string;
  share_url: string;
  expired_at: string;
}

export interface CreatePredictionShareInput {
  predictionId: string;
  targetId: string;
  /** Days the link stays valid (1-7). */
  expiresIn: number;
}

/** Creates a shareable link for one target's result of a prediction. */
export function createPredictionShare(
  input: CreatePredictionShareInput
): Promise<PredictionSharePublic> {
  return postWithAuth<PredictionSharePublic>('/api/v1/predictions/shares', {
    prediction_id: input.predictionId,
    target_id: input.targetId,
    expires_in: input.expiresIn,
  });
}
