import { describe, expect, it, vi } from 'vitest';

import type { SpacePublic } from '@/lib/api';
import { describeSpace } from '../describeSpace';

const TEXTS: Record<string, string> = { space_conj_and: ' and ', space_no_description: 'No description available.' };
vi.mock('@/lib/i18n', () => ({
  t: (key: string, targets?: string) => (key === 'space_looks_for' ? `Looks for ${targets}.` : TEXTS[key]),
}));

const space = (overrides: Partial<SpacePublic>) => overrides as SpacePublic;

describe('describeSpace', () => {
  it('names what the space looks for', () => {
    expect(describeSpace(space({ enabled_target_names: ['Violent'] }))).toBe('Looks for Violent.');
    expect(describeSpace(space({ enabled_target_names: ['AI-Generated', 'Violent', 'Explicit'] }))).toBe(
      'Looks for AI-Generated, Violent and Explicit.'
    );
  });

  it("falls back to the space's own description", () => {
    expect(describeSpace(space({ enabled_target_names: [], description: 'Our own' }))).toBe('Our own');
    expect(describeSpace(space({ enabled_target_names: [], description: null }))).toBe('No description available.');
  });
});
