/** Scrolls the element with `id` to the top of the viewport, smoothly unless the user prefers reduced motion. */
export function revealSection(id: string): void {
  if (!import.meta.client) return
  const el = document.getElementById(id)
  if (!el) return
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  el.scrollIntoView({ block: 'start', behavior: reduce ? 'auto' : 'smooth' })
}
