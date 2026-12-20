import { describe, expect, it } from 'vitest';

import { isColorSchemeReport } from '../colorSchemeMessages';

describe('isColorSchemeReport', () => {
  it('takes light and dark only', () => {
    expect(isColorSchemeReport({ type: 'COLOR_SCHEME', scheme: 'light' })).toBe(true);
    expect(isColorSchemeReport({ type: 'COLOR_SCHEME', scheme: 'dark' })).toBe(true);
    expect(isColorSchemeReport({ type: 'COLOR_SCHEME', scheme: '../evil' })).toBe(false);
    expect(isColorSchemeReport({ type: 'OPEN_TAB', scheme: 'dark' })).toBe(false);
    expect(isColorSchemeReport(null)).toBe(false);
  });
});
