import { beforeEach, describe, it, expect, vi } from 'vitest';

import type { ClassifyImageResult } from '@/lib/messaging/classifyMessages';
import type { VerifyResultItem } from '@/lib/messaging/verifyMessages';
import {
  clearOverlayState,
  getEntry,
  getPageStats,
  markProcessing,
  recordFeedback,
  recordShare,
  runVerify,
  setResult,
  setVerdict,
  setVerifyTransport,
} from '../store';
import { entryVerdict } from '../targetView';

vi.mock('@/lib/i18n', () => ({ t: (key: string) => key }));

const el = {} as HTMLImageElement;
const ALL = { aiGenerated: true, violent: true, explicit: true };

type Success = Extract<ClassifyImageResult, { status: 'success' }>;

/** A first check's result with these confidences. */
function firstCheck(confidences: Partial<Record<keyof typeof ALL, number>>): Success {
  return {
    status: 'success',
    src: 'a',
    categories: Object.fromEntries(
      Object.entries(confidences).map(([key, confidence]) => [key, { detected: false, confidence, matches: [] }])
    ),
  } as unknown as Success;
}

const item = (category: VerifyResultItem['category'], score: number): VerifyResultItem => ({
  targetId: `t-${category}`,
  category,
  score,
  label: 'label',
});

async function closerCheck(results: VerifyResultItem[]): Promise<void> {
  setVerifyTransport(async () => ({ success: true, data: { predictionId: 'p1', results } }));
  await runVerify('a');
}

describe('a closer result', () => {
  beforeEach(() => {
    clearOverlayState();
    markProcessing('a', el);
  });

  it('clears an image the first check flagged', async () => {
    setResult('a', el, firstCheck({ aiGenerated: 95 }));
    expect(entryVerdict(getEntry('a')!, ALL)).toBe('strong');

    await closerCheck([item('aiGenerated', 4)]);
    expect(entryVerdict(getEntry('a')!, ALL)).not.toBe('strong');
  });

  it('flags an image the first check let through', async () => {
    setResult('a', el, firstCheck({ aiGenerated: 5 }));
    await closerCheck([item('aiGenerated', 96)]);
    expect(entryVerdict(getEntry('a')!, ALL)).toBe('strong');
  });

  it('leaves targets it doesn’t cover to the first check', async () => {
    setResult('a', el, firstCheck({ aiGenerated: 95, violent: 90 }));
    await closerCheck([item('aiGenerated', 4)]);
    expect(entryVerdict(getEntry('a')!, ALL)).toBe('strong');
  });

  it('doesn’t flag for a target the user switched off', async () => {
    setResult('a', el, firstCheck({}));
    await closerCheck([item('violent', 99)]);
    expect(entryVerdict(getEntry('a')!, { ...ALL, violent: false })).not.toBe('strong');
  });

  it('counts in the popup once applied', async () => {
    setResult('a', el, firstCheck({ aiGenerated: 95 }));
    setVerdict('a', 'strong');
    expect(getPageStats()).toEqual({ checked: 1, flagged: 1 });
    setVerdict('a', 'none');
    expect(getPageStats()).toEqual({ checked: 1, flagged: 0 });
  });

  it('survives another copy of the image being checked on the device', async () => {
    setResult('a', el, firstCheck({ aiGenerated: 95 }));
    await closerCheck([item('aiGenerated', 4)]);
    markProcessing('a', el);
    setResult('a', el, firstCheck({ aiGenerated: 95 }));
    expect(entryVerdict(getEntry('a')!, ALL)).not.toBe('strong');
  });

  it('remembers feedback and links per target until the next check', async () => {
    setResult('a', el, firstCheck({}));
    await closerCheck([item('aiGenerated', 4)]);
    recordFeedback('a', 't1', false);
    recordShare('a', 't2', 'http://link');
    expect(getEntry('a')!.verify).toMatchObject({ feedback: { t1: false }, shares: { t2: 'http://link' } });

    await closerCheck([item('aiGenerated', 4)]);
    expect(getEntry('a')!.verify.feedback).toBeUndefined();
  });

  it('keeps where an error can be fixed', async () => {
    setVerifyTransport(async () => ({ success: false, error: 'no tokens', remedy: 'account' }));
    await runVerify('a');
    expect(getEntry('a')!.verify).toEqual({ state: 'error', error: 'no tokens', remedy: 'account' });
  });
});
