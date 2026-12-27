import { describe, it, expect, vi } from 'vitest';

import { ApiError } from '@/lib/api/errors';
import { t } from '@/lib/i18n';
import {
  VerificationError,
  describeReactionError,
  describeShareError,
  describeVerifyError,
} from '../errors';

// `browser.i18n` isn't part of the fake browser: messages come back as their keys
vi.mock('@/lib/i18n', () => ({ t: vi.fn((key: string) => key) }));

describe('describeVerifyError', () => {
  it.each([
    [400, 'verify_error_unsupported_media'],
    [413, 'verify_error_too_large'],
    [422, 'verify_error_unsupported_media'],
    [429, 'verify_error_limit'],
    [500, 'verify_error_server'],
    [503, 'verify_error_server'],
    [507, 'verify_error_server'],
    [403, 'badge_error_verify'],
  ])('words a %i without the API’s own English', (status, key) => {
    expect(describeVerifyError(new ApiError('technical detail', status))).toEqual({ error: key });
  });

  // A rate limit names the wait its window has left; a quota names none
  it.each([
    [undefined, 'verify_error_limit'],
    [1, 'verify_error_too_fast_one'],
    [8, 'verify_error_too_fast'],
    [59, 'verify_error_too_fast'],
    [60, 'verify_error_too_fast_minutes_one'],
    [61, 'verify_error_too_fast_minutes'],
  ])('tells a rate limit that passes in %s s from a limit that is reached', (retryAfter, key) => {
    expect(describeVerifyError(new ApiError('technical detail', 429, retryAfter))).toEqual({ error: key });
  });

  it('says how long a rate limit asks to wait', () => {
    vi.mocked(t).mockImplementation((key, substitutions) => `${key}:${String(substitutions)}`);
    try {
      expect(describeVerifyError(new ApiError('', 429, 8)).error).toBe('verify_error_too_fast:8');
      expect(describeVerifyError(new ApiError('', 429, 150)).error).toBe('verify_error_too_fast_minutes:3');
    } finally {
      vi.mocked(t).mockImplementation((key) => key);
    }
  });

  it('leads to where the user can fix it', () => {
    expect(describeVerifyError(new ApiError('', 402))).toEqual({
      error: 'verify_error_out_of_tokens',
      remedy: 'tokens',
    });
    expect(describeVerifyError(new ApiError('', 404))).toEqual({
      error: 'verify_error_space_gone',
      remedy: 'spaces',
    });
  });

  it('lets the step name the reason where the status would mislead', () => {
    expect(describeVerifyError(new VerificationError('upload'))).toEqual({ error: 'verify_error_upload' });
    expect(describeVerifyError(new VerificationError('timeout'))).toEqual({ error: 'verify_error_timeout' });
  });

  it('keeps the message of an ended session', () => {
    expect(describeVerifyError(new ApiError('session over', 401))).toEqual({ error: 'session over' });
  });

  it('tells no connection from a failed check', () => {
    expect(describeVerifyError(new TypeError('Failed to fetch'))).toEqual({ error: 'error_offline' });
    expect(describeVerifyError(new Error('anything else'))).toEqual({ error: 'badge_error_verify' });
  });
});

describe('describeShareError', () => {
  it('says when the files are gone, and only then', () => {
    expect(describeShareError(new ApiError('', 410))).toBe('menu_share_error_expired');
    expect(describeShareError(new ApiError('', 500))).toBe('menu_share_error');
  });
});

describe('describeReactionError', () => {
  it('tells feedback already given from feedback that failed', () => {
    expect(describeReactionError(new ApiError('', 409))).toEqual({
      error: 'menu_feedback_error_given',
      alreadyGiven: true,
    });
    expect(describeReactionError(new ApiError('', 500))).toEqual({
      error: 'menu_feedback_error',
      alreadyGiven: false,
    });
  });
});
