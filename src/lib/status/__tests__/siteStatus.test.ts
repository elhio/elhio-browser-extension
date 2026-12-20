import { describe, expect, it } from 'vitest';

import { getSiteStatus, websiteHost } from '../siteStatus';

const site = {
  isActive: true,
  exceptionSites: ['skipped.example'],
  host: 'news.example' as string | null,
  stats: { checked: 24, flagged: 3 },
  isSilent: false,
};

describe('getSiteStatus', () => {
  it.each([
    ['flagged', {}],
    ['clear', { stats: { checked: 24, flagged: 0 } }],
    ['waiting', { stats: { checked: 0, flagged: 0 } }],
    ['waiting', { stats: null }],
    ['unreached', { stats: null, isSilent: true }],
    ['unsupported', { stats: null, isSilent: true, host: 'addons.mozilla.org' }],
    ['skipped', { host: 'skipped.example' }],
    ['unsupported', { host: null, stats: null }],
    ['off', { isActive: false }],
  ])('is %s for %o', (status, change) => {
    expect(getSiteStatus({ ...site, ...change })).toBe(status);
  });

  it('names the reason that has to be solved first', () => {
    const silentAndSkipped = { ...site, host: 'skipped.example', stats: null, isSilent: true };
    expect(getSiteStatus(silentAndSkipped)).toBe('skipped');
    expect(getSiteStatus({ ...silentAndSkipped, isActive: false })).toBe('off');
  });
});

describe('websiteHost', () => {
  it.each([
    ['https://news.example/a?b', 'news.example'],
    ['http://localhost:5173/', 'localhost'],
    ['chrome://newtab/', null],
    ['file:///tmp/a.html', null],
    ['', null],
    [undefined, null],
  ])('reads %s as %s', (url, host) => {
    expect(websiteHost(url)).toBe(host);
  });
});
