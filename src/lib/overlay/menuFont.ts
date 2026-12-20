import { browser } from 'wxt/browser';

/** The name `menu.css` asks for. */
const FAMILY = 'Elhio Inter';

let loading: Promise<void> | undefined;

/**
 * Gives the menu on an image the website's font, once per page and only when a menu opens.
 *
 * An `@font-face` rule would belong to the website the menu is on, whose security policy may refuse
 * the file. Handed over as bytes, the font loads on any page. Without it the menu shows the system's
 * font, so a failure is no more than that.
 */
export function loadMenuFont(): Promise<void> {
  loading ??= (async () => {
    const file = await fetch(browser.runtime.getURL('/fonts/inter.woff2'));
    const font = new FontFace(FAMILY, await file.arrayBuffer(), { weight: '100 900' });
    document.fonts.add(await font.load());
  })().catch((error) => {
    console.debug('[Elhio] The menu keeps the system font:', error);
  });
  return loading;
}
