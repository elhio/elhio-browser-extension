import { useRef } from "react"
import { Conifer } from "./Conifer"
import { Owl } from "./Owl"
import { useGaze } from "./useGaze"

/** Stars, shown only at night (`--scene-stars`). */
const STARS = [
  [40, 150],
  [110, 214],
  [232, 138],
  [300, 198],
  [362, 158],
  [440, 128],
  [522, 190],
  [572, 148],
  [482, 250],
  [88, 300],
  [262, 270],
  [402, 300],
  [560, 320],
  [30, 382],
  [176, 404],
  [330, 350],
  [520, 360],
] as const

/** A round tree standing on `base`: a trunk and a crown of radius `r`. */
function RoundTree({ x, base, r }: { x: number; base: number; r: number }) {
  return (
    <>
      <rect
        x={x - 2.5}
        y={base - r}
        width={5}
        height={r}
        className="fill-scene-trunk"
      />
      <circle cx={x} cy={base - r * 1.7} r={r} className="fill-scene-crown" />
    </>
  )
}

/**
 * The website's log-in picture (web-app, src/components/illustrations/AuthScene.tsx), kept in step
 * with it, as the setup's: the logo owl peeking in from the bottom-right corner, which
 * `xMaxYMax slice` keeps at any panel size. Its pupils follow the pointer and the caret
 * (`useGaze`). Decorative; the default export is for `lazy()`.
 *
 * @example
 * ```tsx
 * const SetupScene = lazy(() => import("@/components/illustrations/SetupScene"))
 * <Suspense><SetupScene /></Suspense>
 * ```
 */
export default function SetupScene() {
  const ref = useRef<SVGSVGElement>(null)
  useGaze(ref)

  return (
    <svg
      ref={ref}
      viewBox="0 0 600 800"
      preserveAspectRatio="xMaxYMax slice"
      className="absolute inset-0 block size-full"
      aria-hidden="true"
      data-testid="setup-scene"
    >
      <rect width="600" height="800" className="fill-scene-sky" />
      <g className="fill-scene-star opacity-(--scene-stars)">
        {STARS.map(([x, y], index) => (
          <circle key={`${x}-${y}`} cx={x} cy={y} r={index % 3 ? 1.4 : 2} />
        ))}
      </g>
      <circle
        cx="180"
        cy="330"
        r="62"
        className="fill-scene-sun opacity-(--scene-halo)"
      />
      <circle cx="180" cy="330" r="40" className="fill-scene-sun" />
      <path
        d="M0,460 L50,438 L110,452 L230,372 L320,430 L380,422 L440,440 L520,398 L600,418 V620 H0 Z"
        className="fill-scene-mountain"
      />
      <path
        d="M230,372 L206,388 L218,385 L225,392 L235,385 L245,391 L256,387 Z M520,398 L499,411 L508,408 L515,414 L523,407 L532,412 L543,410 Z"
        className="fill-scene-snow"
      />
      <path
        d="M0,500 C80,480 170,490 260,494 S420,468 500,480 S580,494 600,488 V800 H0 Z"
        className="fill-scene-hill"
      />
      <Conifer x={48} base={566} scale={1.15} />
      <Conifer x={86} base={568} scale={0.9} />
      <Conifer x={16} base={570} scale={0.72} />
      <RoundTree x={250} base={572} r={22} />
      <RoundTree x={292} base={566} r={30} />
      <RoundTree x={334} base={576} r={18} />
      <Conifer x={430} base={560} scale={1} />
      <Conifer x={462} base={562} scale={0.78} />
      <path
        d="M0,600 C120,585 250,612 380,598 S540,586 600,596 V800 H0 Z"
        className="fill-scene-meadow"
      />
      <path
        d="M-12,800 C-2,756 48,730 102,734 C148,737 176,768 184,800 Z M192,800 C198,782 216,774 234,778 C248,782 254,792 256,800 Z"
        className="fill-scene-rock"
      />
      <ellipse
        cx="70"
        cy="752"
        rx="18"
        ry="6"
        transform="rotate(-12 70 752)"
        className="fill-scene-rock-light"
      />
      <path
        d="M0,772 C160,762 380,768 600,778 V800 H0 Z"
        className="fill-scene-ground"
      />
      {/* The body's cuts (local 330 and 420) fall outside the frame, at its local 259. */}
      <Owl x={341} y={541} scale={1} watching />
    </svg>
  )
}
