import { useEffect } from "react"

// Lumière qui suit le curseur dans les cartes marquées [data-spot] d'un conteneur.
// Met à jour --mx/--my (position du halo) et, avec tilt, --rx/--ry (inclinaison 3D).
// Souris uniquement ; l'inclinaison est coupée si l'utilisateur réduit les mouvements.
export default function useSpotlight(containerRef, { tilt = false, maxTilt = 6 } = {}) {
  useEffect(() => {
    const container = containerRef.current
    if (!container || !window.matchMedia("(pointer: fine)").matches) return undefined
    const allowTilt = tilt && !window.matchMedia("(prefers-reduced-motion: reduce)").matches

    let active = null
    let frame = 0
    let last = null

    const reset = (card) => {
      if (!card) return
      card.classList.remove("is-lit")
      card.style.removeProperty("--rx")
      card.style.removeProperty("--ry")
    }
    const apply = () => {
      frame = 0
      if (!last) return
      const { card, x, y } = last
      const rect = card.getBoundingClientRect()
      const px = x - rect.left
      const py = y - rect.top
      card.style.setProperty("--mx", `${px}px`)
      card.style.setProperty("--my", `${py}px`)
      if (allowTilt) {
        card.style.setProperty("--ry", `${((px / rect.width) - 0.5) * maxTilt * 2}deg`)
        card.style.setProperty("--rx", `${(0.5 - (py / rect.height)) * maxTilt * 2}deg`)
      }
    }
    const onMove = (event) => {
      if (event.pointerType && event.pointerType !== "mouse") return
      const card = event.target.closest?.("[data-spot]") || null
      if (card !== active) {
        reset(active)
        active = card
        card?.classList.add("is-lit")
      }
      if (!card) return
      last = { card, x: event.clientX, y: event.clientY }
      if (!frame) frame = requestAnimationFrame(apply)
    }
    const onLeave = () => {
      reset(active)
      active = null
    }

    container.addEventListener("pointermove", onMove)
    container.addEventListener("pointerleave", onLeave)
    return () => {
      container.removeEventListener("pointermove", onMove)
      container.removeEventListener("pointerleave", onLeave)
      if (frame) cancelAnimationFrame(frame)
    }
  }, [containerRef, tilt, maxTilt])
}
