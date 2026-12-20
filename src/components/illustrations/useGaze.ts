import { type RefObject, useEffect } from "react"
import { useMediaQuery } from "@/hooks/useMediaQuery"

/**
 * How far the pupils may move, in the owl's own units: a subtle 4 (they would touch the eye's
 * edge at about 9).
 */
const REACH = 4
/** Closer than this (px) to the eyes, the pupils move less, so they don't jump past the target. */
const NEAR = 160
/** Where the pupils rest: towards the form on the left. */
const REST = [-3.4, -0.5] as const

/** The fields the owl reads: text-like inputs, not checkboxes or buttons. */
const TEXT_TYPES = new Set([
  "text",
  "email",
  "password",
  "search",
  "tel",
  "url",
])

const isTextField = (el: EventTarget | null): el is HTMLInputElement =>
  el instanceof HTMLInputElement && TEXT_TYPES.has(el.type)

let measure: CanvasRenderingContext2D | null | undefined

/** Where the caret of `el` is on screen, measured with the field's own font. */
function caret(el: HTMLInputElement) {
  const box = el.getBoundingClientRect()
  const y = box.top + box.height / 2
  measure ??= document.createElement("canvas").getContext("2d")
  if (!measure) return { x: box.left + box.width / 2, y }
  const style = getComputedStyle(el)
  measure.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`
  const text = el.type === "password" ? "•".repeat(el.value.length) : el.value
  let end = text.length
  try {
    // Email fields have no selection API: their caret counts as at the end.
    end = el.selectionStart ?? end
  } catch {
    // The caret counts as at the end.
  }
  const width = measure.measureText(text.slice(0, end)).width
  const x = box.left + Number.parseFloat(style.paddingLeft) + width
  return { x: Math.min(x - el.scrollLeft, box.right - 8), y }
}

/**
 * Lets a `watching` owl (`OwlFace`) in `ref`'s SVG look about: its pupils follow the pointer and
 * the focused field's caret while someone types. Only two CSS variables change, eased by the
 * owl's transition; with reduced motion the pupils rest towards the form and nothing listens.
 *
 * @param ref - The scene's `<svg>`.
 *
 * @example
 * ```tsx
 * const ref = useRef<SVGSVGElement>(null)
 * useGaze(ref)
 * return <svg ref={ref}><Owl x={341} y={541} scale={1} watching /></svg>
 * ```
 */
export function useGaze(ref: RefObject<SVGSVGElement | null>) {
  const reduced = useMediaQuery("(prefers-reduced-motion: reduce)")

  useEffect(() => {
    const svg = ref.current
    if (!svg) return
    const set = (x: number, y: number) => {
      svg.style.setProperty("--gaze-x", `${x.toFixed(2)}px`)
      svg.style.setProperty("--gaze-y", `${y.toFixed(2)}px`)
    }
    set(...REST)
    if (reduced) return

    const eyes = svg.querySelectorAll("[data-owl-eye]")
    const look = (x: number, y: number) => {
      if (eyes.length === 0) return
      let cx = 0
      let cy = 0
      for (const eye of eyes) {
        const box = eye.getBoundingClientRect()
        cx += box.left + box.width / 2
        cy += box.top + box.height / 2
      }
      const dx = x - cx / eyes.length
      const dy = y - cy / eyes.length
      const distance = Math.hypot(dx, dy) || 1
      const move = REACH * Math.min(1, distance / NEAR)
      set((dx / distance) * move, (dy / distance) * move)
    }

    let frame = 0
    let pointer: [number, number] | null = null
    const onPointer = (event: PointerEvent) => {
      // While someone types, the caret has the owl's attention.
      if (isTextField(document.activeElement)) return
      pointer = [event.clientX, event.clientY]
      frame ||= requestAnimationFrame(() => {
        frame = 0
        if (pointer) look(...pointer)
      })
    }
    const onField = (event: Event) => {
      const field = event.target
      if (!isTextField(field)) return
      const at = caret(field)
      look(at.x, at.y)
    }
    const onLeave = (event: FocusEvent) => {
      if (isTextField(event.target) && !isTextField(event.relatedTarget))
        set(...REST)
    }

    const fieldEvents = ["focusin", "input", "keyup", "click", "select"]
    window.addEventListener("pointermove", onPointer, { passive: true })
    for (const name of fieldEvents) document.addEventListener(name, onField)
    document.addEventListener("focusout", onLeave)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener("pointermove", onPointer)
      for (const name of fieldEvents)
        document.removeEventListener(name, onField)
      document.removeEventListener("focusout", onLeave)
    }
  }, [ref, reduced])
}
