import { useEffect } from 'react';

/** The sections load their data after the page is there; by then they have their final height. */
const SETTLE_MS = 3000;

/**
 * Scrolls to the section named in the address (`options.html#spaces`), which is how the menu on an image
 * sends people to the place that helps.
 *
 * The browser's own jump comes too early for a page drawn by React, and the sections above still grow
 * while they load. So the section is kept in view until the page has settled or the user takes over.
 */
export function useScrollToSection(): void {
  useEffect(() => {
    const section = document.getElementById(location.hash.slice(1));
    if (!section) return;

    const observer = new ResizeObserver(() => section.scrollIntoView({ block: 'start' }));
    const stop = () => observer.disconnect();
    const takeover = ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const;

    observer.observe(document.body);
    for (const type of takeover) window.addEventListener(type, stop, { once: true, passive: true });
    const timer = setTimeout(stop, SETTLE_MS);

    return () => {
      stop();
      clearTimeout(timer);
      for (const type of takeover) window.removeEventListener(type, stop);
    };
  }, []);
}
