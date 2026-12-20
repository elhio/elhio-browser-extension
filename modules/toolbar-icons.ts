import { mkdir, readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import sharp from 'sharp';
import 'wxt';
import { defineWxtModule } from 'wxt/modules';
import { TOOLBAR_ICON_SIZES, toolbarIconPaths } from '../src/lib/toolbar/iconPaths';

/** The pictures by look: the file they come from, and the colour of its `currentColor`. */
const LOOKS = {
  light: { source: 'assets/logo.svg', color: '#0C0A09' },
  dark: { source: 'assets/logo.svg', color: '#FFFFFF' },
  tile: { source: 'assets/tile.svg', color: '' }
} as const;

const FILES = (Object.keys(LOOKS) as (keyof typeof LOOKS)[]).flatMap((look) =>
  TOOLBAR_ICON_SIZES.map((size) => ({ look, size, file: toolbarIconPaths(look)[size]!.slice(1) }))
);

/**
 * Gives the toolbar button the website's tab icon: the plain mark, black on light and white on dark.
 *
 * Firefox picks between the two by itself. Chrome and Safari have no such setting, so there the background
 * swaps them (`src/lib/toolbar/toolbarIcon.ts`), and the button starts with the tile, which reads on both.
 *
 * `@wxt-dev/auto-icons` makes the manifest's `icons`, the same tile, for the browser's own lists. The
 * toolbar's icon also has to be set explicitly for Safari: without a `default_icon`, iOS falls back to the
 * container app's icon (https://bugs.webkit.org/show_bug.cgi?id=290531).
 */
export default defineWxtModule({
  name: 'toolbar-icons',
  setup(wxt) {
    const isFirefox = wxt.config.browser === 'firefox';

    wxt.hooks.hook('build:manifestGenerated', (_wxt, manifest) => {
      const button = manifest.action ?? manifest.browser_action;
      if (!button) throw new Error('toolbar-icons: the manifest has no toolbar button to give an icon');
      button.default_icon = toolbarIconPaths(isFirefox ? 'light' : 'tile');

      if (isFirefox) {
        // Named after the toolbar's text: `light` is the icon beside light text, so for a dark toolbar.
        const [light, dark] = [toolbarIconPaths('dark'), toolbarIconPaths('light')];
        Object.assign(button, {
          theme_icons: TOOLBAR_ICON_SIZES.map((size) => ({ light: light[size], dark: dark[size], size }))
        });
      }
    });

    wxt.hooks.hook('build:done', async (_wxt, output) => {
      await mkdir(resolve(wxt.config.outDir, 'toolbar'), { recursive: true });
      await Promise.all(
        FILES.map(async ({ look, size, file }) => {
          const svg = await readFile(resolve(wxt.config.srcDir, LOOKS[look].source), 'utf8');
          // Drawn at the final size, or the small ones would be scaled up from the file's 22 units.
          await sharp(Buffer.from(svg.replace('currentColor', LOOKS[look].color)), { density: 1600 })
            .resize(size)
            .png()
            .toFile(resolve(wxt.config.outDir, file));
          output.publicAssets.push({ type: 'asset', fileName: file });
        })
      );
    });

    wxt.hooks.hook('prepare:publicPaths', (_wxt, paths) => {
      for (const { file } of FILES) paths.push(file);
    });
  },
});
