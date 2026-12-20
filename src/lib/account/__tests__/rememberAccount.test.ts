import { beforeEach, describe, expect, it } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';

import { clearSession } from '@/lib/settings/store';
import { accessToken, seedSignedIn } from '@/test-utils/session';
import { lastAccount } from '../lastAccount';
import { rememberAccount } from '../rememberAccount';

const usage = { base_tokens: 100, purchased_tokens: 0, rewarded_tokens: 0, consumed_tokens: 5 };
const spaces = [{ id: 's1', name: 'Default', enabled_media: ['image'], enabled_target_names: [] }];

describe('rememberAccount', () => {
  beforeEach(async () => {
    fakeBrowser.reset();
    await seedSignedIn();
  });

  it('keeps all parts that arrive at the same time', async () => {
    await Promise.all([rememberAccount('u1', { usage }), rememberAccount('u1', { spaces })]);
    expect(await lastAccount.getValue()).toEqual({ session: 'u1', usage, spaces });
  });

  it('keeps nothing of the account before', async () => {
    await rememberAccount('u1', { usage });
    await seedSignedIn({ token: accessToken('u2') });
    await rememberAccount('u2', { spaces });
    expect(await lastAccount.getValue()).toEqual({ session: 'u2', spaces });
  });

  it('ignores an answer for somebody who is no longer logged in', async () => {
    await clearSession();
    await rememberAccount('u1', { usage });
    expect(await lastAccount.getValue()).toBeNull();
  });

  it('keeps nothing when the token names no user', async () => {
    await seedSignedIn({ token: 'not-a-jwt' });
    await rememberAccount('signed-in', { usage });
    expect(await lastAccount.getValue()).toBeNull();
  });

  it('is forgotten when the session ends', async () => {
    await rememberAccount('u1', { usage });
    await clearSession();
    expect(await lastAccount.getValue()).toBeNull();
  });
});
