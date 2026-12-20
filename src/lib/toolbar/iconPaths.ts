/** Whether the system, and with it the browser's toolbar, is light or dark. */
export type ColorScheme = 'light' | 'dark';

/** 16 and 32 for every browser, 19 and 38 for Safari, 48 for dense screens. */
export const TOOLBAR_ICON_SIZES = [16, 19, 32, 38, 48] as const;

/**
 * The toolbar button's pictures, by size. `modules/toolbar-icons.ts` makes these files: the plain mark in
 * black for a light toolbar and in white for a dark one, and the tile, which reads on both.
 */
export function toolbarIconPaths(look: ColorScheme | 'tile'): Record<number, string> {
  return Object.fromEntries(TOOLBAR_ICON_SIZES.map((size) => [size, `/toolbar/${look}-${size}.png`]));
}
