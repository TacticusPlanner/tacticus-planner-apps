/** Scrolls the page back to its top: smoothly, unless the player prefers reduced motion. */
export function scrollPageToTop() {
  const reduceMotion =
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" })
}
