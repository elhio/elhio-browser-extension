import { describe, expect, it } from 'vitest';

import { isSkipped, readSite, skipSite, unskipSite } from '../skippedSites';

describe('isSkipped', () => {
  it.each([
    ['example.com', 'example.com', true],
    ['www.example.com', 'example.com', true],
    ['example.com', 'www.example.com', true],
    ['news.example.com', 'example.com', false],
    ['wwwexample.com', 'example.com', false],
    ['www.com', 'com', false],
  ])('%s with %s on the list: %s', (host, site, expected) => {
    expect(isSkipped(host, [site])).toBe(expected);
  });
});

describe('skipSite and unskipSite', () => {
  it('keep a website on the list once', () => {
    expect(skipSite(['a.example'], 'b.example')).toEqual(['a.example', 'b.example']);
    expect(skipSite(['www.a.example'], 'a.example')).toEqual(['www.a.example']);
  });

  it('take it off however it was written', () => {
    expect(unskipSite(['a.example', 'www.a.example', 'b.example'], 'www.a.example')).toEqual(['b.example']);
  });
});

describe('readSite', () => {
  // The first four and the refused ones are the Apple app's (ExceptionSiteTests.swift)
  it.each([
    ['news.example.com', 'news.example.com'],
    ['  News.Example.com ', 'news.example.com'],
    ['https://photos.example.org/album?x=1', 'photos.example.org'],
    ['localhost', 'localhost'],
    ['localhost:5173', 'localhost'],
    ['example.com/a?b', 'example.com'],
    ['müller.example', 'xn--mller-kva.example'],
    ['192.168.0.1', '192.168.0.1'],
  ])('reads %s as %s', (input, host) => {
    expect(readSite(input)).toBe(host);
  });

  it.each(['', 'example', 'not a site', 'exa_mple.com', '-bad.com', 'a..com', '5', 'chrome://extensions', 'ftp://a.example'])(
    'refuses "%s"',
    (input) => {
      expect(readSite(input)).toBeNull();
    }
  );
});
