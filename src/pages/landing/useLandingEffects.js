import { useEffect } from "react"

// Effets de la landing qui demandent du JavaScript : halo qui suit la souris,
// parallaxe du haut de page, inclinaison et lumière des cartes de prix,
// compteur des prix. Rien ne tourne avec prefers-reduced-motion, et les
// effets de souris sont ignorés sur écran tactile.
export default function useLandingEffects(rootRef, planCount = 0) {
  useEffect(() => {
    const root = rootRef.current
    if (!root) return undefined
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    const finePointer = window.matchMedia("(pointer: fine)").matches
    const cleanups = []

    if (!reduce && finePointer) {
      const glow = root.querySelector(".kl-glow")
      const scene = root.querySelector("[data-parallax]")
      let frame = 0
      let last = null
      const onMove = (event) => {
        last = event
        if (frame) return
        frame = requestAnimationFrame(() => {
          frame = 0
          if (glow) {
            glow.style.transform = `translate3d(${last.clientX}px, ${last.clientY}px, 0)`
            glow.classList.add("is-on")
          }
          if (scene) {
            const box = scene.getBoundingClientRect()
            if (box.bottom > 0 && box.top < window.innerHeight) {
              scene.style.setProperty("--mx", ((last.clientX - box.left) / box.width - 0.5).toFixed(3))
              scene.style.setProperty("--my", ((last.clientY - box.top) / box.height - 0.5).toFixed(3))
            }
          }
        })
      }
      const onLeave = () => glow?.classList.remove("is-on")
      window.addEventListener("pointermove", onMove, { passive: true })
      document.addEventListener("pointerleave", onLeave)
      cleanups.push(() => {
        window.removeEventListener("pointermove", onMove)
        document.removeEventListener("pointerleave", onLeave)
        cancelAnimationFrame(frame)
      })

      root.querySelectorAll("[data-tilt]").forEach((card) => {
        const move = (event) => {
          const box = card.getBoundingClientRect()
          const x = (event.clientX - box.left) / box.width
          const y = (event.clientY - box.top) / box.height
          card.style.setProperty("--sx", `${(x * 100).toFixed(1)}%`)
          card.style.setProperty("--sy", `${(y * 100).toFixed(1)}%`)
          card.style.setProperty("--rx", `${((0.5 - y) * 8).toFixed(2)}deg`)
          card.style.setProperty("--ry", `${((x - 0.5) * 8).toFixed(2)}deg`)
          card.classList.add("is-lit")
        }
        const leave = () => {
          card.classList.remove("is-lit")
          card.style.setProperty("--rx", "0deg")
          card.style.setProperty("--ry", "0deg")
        }
        card.addEventListener("pointermove", move)
        card.addEventListener("pointerleave", leave)
        cleanups.push(() => {
          card.removeEventListener("pointermove", move)
          card.removeEventListener("pointerleave", leave)
        })
      })
    }

    const counters = [...root.querySelectorAll("[data-count]")].filter((el) => Number(el.dataset.count) > 0)
    if (!reduce && counters.length && "IntersectionObserver" in window) {
      const format = (value) => new Intl.NumberFormat(document.documentElement.lang === "en" ? "en-GB" : "fr-FR").format(value)
      const observer = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return
          observer.unobserve(entry.target)
          const el = entry.target
          const target = Number(el.dataset.count)
          const start = performance.now()
          const tick = (now) => {
            const progress = Math.min(1, (now - start) / 900)
            el.textContent = format(Math.round(target * (1 - Math.pow(1 - progress, 3))))
            if (progress < 1) requestAnimationFrame(tick)
          }
          requestAnimationFrame(tick)
        })
      }, { threshold: 0.6 })
      counters.forEach((el) => observer.observe(el))
      cleanups.push(() => observer.disconnect())
    }

    return () => cleanups.forEach((fn) => fn())
  }, [rootRef, planCount])
}
