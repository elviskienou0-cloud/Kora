import { useEffect, useRef } from "react"

// Halo doré qui suit le curseur sur toute la page d'accueil.
// Souris uniquement : rien sur écran tactile, ni si l'utilisateur réduit les mouvements.
export default function CursorGlow() {
  const ref = useRef(null)

  useEffect(() => {
    const glow = ref.current
    const fine = window.matchMedia("(pointer: fine)").matches
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    if (!glow || !fine || reduce) return undefined

    let frame = 0
    let x = 0
    let y = 0
    const paint = () => {
      frame = 0
      glow.style.transform = `translate3d(${x}px, ${y}px, 0)`
    }
    const onMove = (event) => {
      if (event.pointerType && event.pointerType !== "mouse") return
      x = event.clientX
      y = event.clientY
      glow.classList.add("is-on")
      if (!frame) frame = requestAnimationFrame(paint)
    }
    const onLeave = () => glow.classList.remove("is-on")

    window.addEventListener("pointermove", onMove, { passive: true })
    document.documentElement.addEventListener("pointerleave", onLeave)
    return () => {
      window.removeEventListener("pointermove", onMove)
      document.documentElement.removeEventListener("pointerleave", onLeave)
      if (frame) cancelAnimationFrame(frame)
    }
  }, [])

  return <div ref={ref} className="kh-cursor-glow" aria-hidden="true" />
}
