import { describe, expect, it } from 'vitest';

import { menuActions } from '../menuActions';

const ready = { signedIn: true, hasSpace: true, verify: { state: 'idle' }, cover: null } as const;

describe('menuActions', () => {
  it('offers the closer check, or what it still needs', () => {
    expect(menuActions(ready)).toEqual(['verify']);
    expect(menuActions({ ...ready, hasSpace: false })).toEqual(['chooseSpace']);
    expect(menuActions({ ...ready, signedIn: false, hasSpace: false })).toEqual(['login']);
  });

  it('keeps the next step last, in the right corner, beside a covered image', () => {
    expect(menuActions({ ...ready, cover: 'covered' })).toEqual(['reveal', 'verify']);
    expect(menuActions({ ...ready, cover: 'uncovered' })).toEqual(['hide', 'verify']);
    expect(menuActions({ ...ready, signedIn: false, cover: 'covered' })).toEqual(['reveal', 'login']);
  });

  it('keeps the check in its place while it runs', () => {
    expect(menuActions({ ...ready, verify: { state: 'pending' }, cover: 'covered' })).toEqual(['reveal', 'verify']);
  });

  it('has no closer check left once it is done', () => {
    expect(menuActions({ ...ready, verify: { state: 'done' } })).toEqual([]);
    expect(menuActions({ ...ready, verify: { state: 'done' }, cover: 'covered' })).toEqual(['reveal']);
  });

  it('offers the way out of an error, or another try without one', () => {
    expect(menuActions({ ...ready, verify: { state: 'error', remedy: 'tokens' } })).toEqual(['buyTokens']);
    expect(menuActions({ ...ready, verify: { state: 'error', remedy: 'spaces' } })).toEqual(['chooseSpace']);
    expect(menuActions({ ...ready, verify: { state: 'error' } })).toEqual(['verify']);
  });
});
