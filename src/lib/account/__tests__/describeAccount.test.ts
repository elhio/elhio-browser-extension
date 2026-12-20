import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';

import { describeUsage, initials } from '../describeAccount';

describe('describeUsage', () => {
  beforeEach(() => {
    vi.spyOn(fakeBrowser.i18n, 'getMessage').mockImplementation((_key, values) => [values].flat().join('/'));
  });

  it('counts every kind of token towards the budget', () => {
    const usage = { base_tokens: 100, purchased_tokens: 60, rewarded_tokens: 40, consumed_tokens: 50 };
    expect(describeUsage(usage)).toEqual({ text: '50/200', percent: 25 });
  });

  it('never fills the bar past its end, nor divides by nothing', () => {
    const none = { base_tokens: 0, purchased_tokens: 0, rewarded_tokens: 0, consumed_tokens: 5 };
    expect(describeUsage({ ...none, base_tokens: 2 }).percent).toBe(100);
    expect(describeUsage(none).percent).toBe(0);
    expect(describeUsage(undefined)).toEqual({ text: '0/0', percent: 0 });
  });
});

describe('initials', () => {
  it.each([
    ['Ada Lovelace', 'AL'],
    ['  ada  ', 'A'],
    ['Maximiliane von Hohenberg', 'MV'],
    ['', '?'],
    [undefined, '?'],
  ])('reads %s as %s', (name, letters) => {
    expect(initials(name)).toBe(letters);
  });
});
