import { describe, it, expect } from 'vitest';

import { verdictOf } from '../verdict';

describe('verdictOf', () => {
  it('keeps the first check careful: it flags from its own thresholds', () => {
    expect(verdictOf('aiGenerated', 89, false)).toBe('possible');
    expect(verdictOf('aiGenerated', 90, false)).toBe('strong');
    expect(verdictOf('violent', 69, false)).toBe('possible');
    expect(verdictOf('violent', 70, false)).toBe('strong');
    expect(verdictOf('explicit', 70, false)).toBe('strong');
  });

  it('flags a closer check from 75 for every target, as the website does', () => {
    for (const category of ['aiGenerated', 'violent', 'explicit'] as const) {
      expect(verdictOf(category, 74, true)).toBe('possible');
      expect(verdictOf(category, 75, true)).toBe('strong');
    }
  });

  it('sees nothing worth a look below 25', () => {
    expect(verdictOf('aiGenerated', 24, false)).toBe('none');
    expect(verdictOf('aiGenerated', 25, false)).toBe('possible');
    expect(verdictOf('violent', 24, true)).toBe('none');
  });
});
