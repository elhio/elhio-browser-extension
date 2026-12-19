import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import sharp from 'sharp';
import 'wxt';
import { defineWxtModule } from 'wxt/modules';

const BASE_ICON = 'assets/owl.svg';
/** 16 and 32 for every browser, 19 and 38 for Safari, 48 for dense screens. */
const SIZES = [16, 19, 32, 38, 48];

const iconPath = (size: number) => `toolbar/${size}.png`;

/**
 * Gives the toolbar button an icon of its own: the owl without its tile.
 *
 * `@wxt-dev/auto-icons` makes the manifest's `icons`, the app's tile, which settings lists and stores
 * show. On a toolbar that tile is a dark badge whose owl blurs at 16 pixels. It also has to be set
 * explicitly for Safari: without a `default_icon`, iOS falls back to the container app's icon rather
 * than to `icons` (https://bugs.webkit.org/show_bug.cgi?id=290531).
 */
export default defineWxtModule({
  name: 'toolbar-icons',
  setup(wxt) {
    wxt.hooks.hook('build:manifestGenerated', (_wxt, manifest) => {
      const button = manifest.action ?? manifest.browser_action;
      if (!button) throw new Error('toolbar-icons: the manifest has no toolbar button to give an icon');
      button.default_icon = Object.fromEntries(SIZES.map((size) => [size, iconPath(size)]));
    });

    wxt.hooks.hook('build:done', async (_wxt, output) => {
      const source = resolve(wxt.config.srcDir, BASE_ICON);
      await mkdir(resolve(wxt.config.outDir, 'toolbar'), { recursive: true });
      await Promise.all(
        SIZES.map(async (size) => {
          await sharp(source).resize(size).png().toFile(resolve(wxt.config.outDir, iconPath(size)));
          output.publicAssets.push({ type: 'asset', fileName: iconPath(size) });
        })
      );
    });

    wxt.hooks.hook('prepare:publicPaths', (_wxt, paths) => {
      for (const size of SIZES) paths.push(iconPath(size));
    });
  },
});
