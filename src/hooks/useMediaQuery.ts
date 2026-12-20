import { useCallback, useSyncExternalStore } from "react"

/**
 * Tracks whether a media query matches. Use it only where one layout must mount instead of
 * another; otherwise hide with CSS.
 *
 * @param query - A CSS media query.
 * @returns Whether it matches now.
 *
 * @example
 * ```ts
 * const isDesktop = useMediaQuery("(min-width: 48rem)")
 * ```
 */
export function useMediaQuery(query: string) {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const list = window.matchMedia(query)
      list.addEventListener("change", onChange)
      return () => list.removeEventListener("change", onChange)
    },
    [query],
  )
  return useSyncExternalStore(subscribe, () => window.matchMedia(query).matches)
}
