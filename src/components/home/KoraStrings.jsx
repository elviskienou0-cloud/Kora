import { useEffect, useRef } from "react"

const STRING_COUNT = 21

// 21 cordes dorées, comme celles de la kora. Elles vibrent quand le pointeur
// les traverse (vitesse du geste = force du pincement), et quelques cordes se
// font pincer doucement au repos. Rendu canvas, désactivé si l'utilisateur
// préfère réduire les animations (les cordes restent alors immobiles).
export default function KoraStrings({ className = "" }) {
  const canvasRef = useRef(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return undefined
    const ctx = canvas.getContext("2d")
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    const strings = Array.from({ length: STRING_COUNT }, () => ({ offset: 0, velocity: 0, bendY: 0.5, glow: 0 }))
    let width = 0
    let height = 0
    let ratio = 1
    let frame = 0
    let running = true
    let lastPointer = null
    let idleTimer = 0
    const introTimers = []

    const resize = () => {
      const rect = canvas.getBoundingClientRect()
      ratio = Math.min(window.devicePixelRatio || 1, 2)
      width = rect.width
      height = rect.height
      canvas.width = Math.round(width * ratio)
      canvas.height = Math.round(height * ratio)
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
      draw()
    }

    // Les cordes s'écartent en éventail du chevalet (en bas) vers le haut.
    const geometry = (index) => {
      const t = index / (STRING_COUNT - 1)
      const topX = width * (0.08 + t * 0.84)
      const bottomX = width * (0.38 + t * 0.24)
      return { topX, bottomX, topY: height * 0.02, bottomY: height * 0.98 }
    }

    const pluck = (index, force, bendY) => {
      const string = strings[index]
      if (!string) return
      string.velocity += force
      string.bendY = Math.min(0.9, Math.max(0.1, bendY))
      string.glow = Math.min(1, string.glow + Math.abs(force) / 18)
    }

    const draw = () => {
      ctx.clearRect(0, 0, width, height)
      for (let i = 0; i < STRING_COUNT; i += 1) {
        const { topX, bottomX, topY, bottomY } = geometry(i)
        const s = strings[i]
        const bendY = topY + (bottomY - topY) * s.bendY
        const baseX = topX + (bottomX - topX) * s.bendY
        const gradient = ctx.createLinearGradient(0, topY, 0, bottomY)
        const alpha = 0.32 + s.glow * 0.68
        gradient.addColorStop(0, `rgba(255, 236, 170, ${alpha * 0.35})`)
        gradient.addColorStop(0.5, `rgba(245, 197, 66, ${alpha})`)
        gradient.addColorStop(1, `rgba(184, 135, 11, ${alpha * 0.6})`)
        ctx.strokeStyle = gradient
        ctx.lineWidth = 1.1 + s.glow * 1.4
        ctx.shadowColor = "rgba(245, 197, 66, 0.8)"
        ctx.shadowBlur = s.glow * 14
        ctx.beginPath()
        ctx.moveTo(topX, topY)
        ctx.quadraticCurveTo(baseX + s.offset * 2, bendY, bottomX, bottomY)
        ctx.stroke()
      }
      ctx.shadowBlur = 0
      // Chevalet
      ctx.fillStyle = "rgba(245, 197, 66, 0.55)"
      ctx.fillRect(width * 0.36, height * 0.975, width * 0.28, 3)
    }

    const tick = () => {
      frame = 0
      let active = false
      for (const s of strings) {
        s.velocity += -0.09 * s.offset
        s.velocity *= 0.955
        s.offset += s.velocity
        s.glow *= 0.965
        if (Math.abs(s.offset) > 0.02 || Math.abs(s.velocity) > 0.02 || s.glow > 0.01) active = true
        else { s.offset = 0; s.velocity = 0; s.glow = 0 }
      }
      draw()
      if (active && running) frame = window.requestAnimationFrame(tick)
    }
    const wake = () => { if (!frame && running) frame = window.requestAnimationFrame(tick) }

    const onPointerMove = (event) => {
      const rect = canvas.getBoundingClientRect()
      const x = event.clientX - rect.left
      const y = event.clientY - rect.top
      if (y < 0 || y > rect.height || x < -40 || x > rect.width + 40) { lastPointer = null; return }
      if (lastPointer) {
        const dx = x - lastPointer.x
        for (let i = 0; i < STRING_COUNT; i += 1) {
          const { topX, bottomX, topY, bottomY } = geometry(i)
          const t = Math.min(1, Math.max(0, (y - topY) / (bottomY - topY)))
          const stringX = topX + (bottomX - topX) * t
          if ((lastPointer.x - stringX) * (x - stringX) < 0) pluck(i, Math.max(-14, Math.min(14, dx * 0.9)), t)
        }
        wake()
      }
      lastPointer = { x, y }
    }

    resize()
    if (reduce) {
      window.addEventListener("resize", resize)
      return () => window.removeEventListener("resize", resize)
    }

    const ambient = () => {
      if (document.visibilityState === "visible") {
        const index = Math.floor(Math.random() * STRING_COUNT)
        pluck(index, (Math.random() > 0.5 ? 1 : -1) * (4 + Math.random() * 5), 0.3 + Math.random() * 0.4)
        wake()
      }
      idleTimer = window.setTimeout(ambient, 1400 + Math.random() * 2200)
    }
    // Entrée : un glissando qui pince les cordes l'une après l'autre.
    strings.forEach((_, index) => introTimers.push(window.setTimeout(() => { pluck(index, 7, 0.5); wake() }, 400 + index * 55)))
    idleTimer = window.setTimeout(ambient, 3200)

    const observer = new IntersectionObserver(([entry]) => {
      running = entry.isIntersecting
      if (running) wake()
    })
    observer.observe(canvas)
    window.addEventListener("pointermove", onPointerMove, { passive: true })
    window.addEventListener("resize", resize)
    return () => {
      running = false
      observer.disconnect()
      window.clearTimeout(idleTimer)
      introTimers.forEach((id) => window.clearTimeout(id))
      if (frame) window.cancelAnimationFrame(frame)
      window.removeEventListener("pointermove", onPointerMove)
      window.removeEventListener("resize", resize)
    }
  }, [])

  return <canvas ref={canvasRef} className={className} aria-hidden="true" />
}
