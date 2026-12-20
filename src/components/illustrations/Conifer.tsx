/**
 * A conifer standing on `base`, 80 units tall at scale 1.
 *
 * @example
 * ```tsx
 * <Conifer x={70} base={244} scale={0.8} />
 * ```
 */
export function Conifer({
  x,
  base,
  scale,
}: {
  x: number
  base: number
  scale: number
}) {
  return (
    <path
      transform={`translate(${x} ${base}) scale(${scale})`}
      d="M0,-80 L-11,-54 L-6,-54 L-16,-28 L-9,-28 L-20,0 L20,0 L9,-28 L16,-28 L6,-54 L11,-54 Z"
      className="fill-scene-conifer"
    />
  )
}
