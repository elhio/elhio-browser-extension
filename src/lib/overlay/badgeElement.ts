import { t, type MessageKey } from '@/lib/i18n';
import type { RingStatus } from './store';

/**
 * The lightweight per-image status ring. Clicking it opens the shared menu for its `src`.
 * (The rich menu UI lives in the React shadow-root overlay, not here.)
 */
export interface BadgeRing {
  host: HTMLElement;
  setStatus: (status: RingStatus) => void;
  /** Puts the keyboard on the ring, as when its menu closes. */
  focus: () => void;
}

/** What the ring says to people who can't see its colour. */
const LABEL_KEYS: Record<RingStatus, MessageKey> = {
  processing: 'badge_ring_processing',
  idle: 'badge_ring_none',
  notice: 'badge_ring_possible',
  alert: 'badge_ring_strong',
  error: 'badge_error_analyze',
};

/**
 * Encapsulated styles for the ring.
 *
 * The host is a fixed 24x24 box pinned at the layer's origin; `badgeLayer` moves it with a
 * `transform`, so no offsets are set here. `all: initial` isolates the ring from the Tailwind reset
 * that shares its shadow tree, and forces an explicit `display` because `all: initial` computes to
 * `inline`. The ring must opt back into pointer events: the layer around it is click-through.
 */
const RING_STYLES = `
  :host {
    all: initial;
    display: block;
    position: absolute;
    top: 0;
    left: 0;
    width: 24px;
    height: 24px;
    pointer-events: auto;
  }
  .ring {
    width: 24px;
    height: 24px;
    padding: 0;
    border-radius: 50%;
    box-sizing: border-box;
    cursor: pointer;
    transition: transform 0.15s ease;
    backdrop-filter: blur(4px);
    box-shadow: 0 2px 6px rgba(0, 0, 0, 0.25);
  }
  .ring:hover { transform: scale(1.1); }

  .ring:focus-visible { outline: 2px solid var(--ring); outline-offset: 2px; }

  /* The colours come from theme.css, through the menu's shadow root. The ring lies on pictures, so its
     grey is see-through stone rather than a token. */
  .ring.idle { border: 3px solid rgb(214 211 209 / 0.85); background: rgb(12 10 9 / 0.25); }
  .ring.notice { border: 3px solid var(--attention-signal); background: color-mix(in srgb, var(--attention-signal) 30%, transparent); }
  .ring.alert { border: 3px solid var(--destructive); background: color-mix(in srgb, var(--destructive) 30%, transparent); }
  .ring.error { border: 3px dashed rgb(214 211 209 / 0.85); background: rgb(12 10 9 / 0.5); }
  .ring.processing {
    border: 3px solid rgb(255 255 255 / 0.25);
    border-top-color: #fff;
    background: rgb(12 10 9 / 0.4);
    animation: elhio-spin 1s linear infinite;
    cursor: wait;
  }
  @keyframes elhio-spin { 100% { transform: rotate(360deg); } }
  @media (prefers-reduced-motion: reduce) {
    .ring { transition: none; }
    .ring.processing { animation-duration: 4s; }
  }
`;

/**
 * Builds a status ring for one image.
 *
 * @param onActivate - Called when the ring is clicked. The ring does not open the menu itself: only
 *   `badgeLayer` knows the image's clipped anchor rect, so it owns that call.
 */
export function createBadgeRing(onActivate: () => void): BadgeRing {
  const host = document.createElement('div');
  // The ring's own shadow is closed, so this attribute on the host is the only handle tests have.
  host.setAttribute('data-elhio-ring', '');
  const shadow = host.attachShadow({ mode: 'closed' });

  const style = document.createElement('style');
  style.textContent = RING_STYLES;

  const ring = document.createElement('button');
  ring.type = 'button';
  ring.className = 'ring processing';
  ring.setAttribute('aria-label', t(LABEL_KEYS.processing));
  ring.setAttribute('aria-haspopup', 'dialog');

  ring.addEventListener('click', (event) => {
    event.preventDefault();
    event.stopPropagation();
    onActivate();
  });

  shadow.append(style, ring);

  return {
    host,
    setStatus: (status) => {
      ring.className = `ring ${status}`;
      ring.setAttribute('aria-label', t(LABEL_KEYS[status]));
    },
    focus: () => ring.focus({ preventScroll: true }),
  };
}
