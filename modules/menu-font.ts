import { createRequire } from 'node:module';
import 'wxt';
import { defineWxtModule } from 'wxt/modules';

const FILE = 'fonts/inter.woff2';

/**
 * Ships the website's font as a file of its own for the menu on an image, which loads it itself (see
 * `src/lib/overlay/menuFont.ts`). The pages get theirs through `pages.css`. The Latin cut covers both
 * of the extension's languages.
 */
export default defineWxtModule({
  name: 'menu-font',
  setup(wxt) {
    wxt.hooks.hook('build:publicAssets', (_wxt, files) => {
      const require = createRequire(import.meta.url);
      files.push({
        absoluteSrc: require.resolve('@fontsource-variable/inter/files/inter-latin-opsz-normal.woff2'),
        relativeDest: FILE,
      });
    });

    wxt.hooks.hook('prepare:publicPaths', (_wxt, paths) => {
      paths.push(FILE);
    });
  },
});
