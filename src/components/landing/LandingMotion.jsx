import { useEffect, useRef, useState } from "react"
import { useNavigate } from "react-router-dom"
import { ArrowRight } from "lucide-react"
import { useI18n } from "@/i18n/kora-i18n.jsx"

function prefersReducedMotion() {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches
}

// Barre de progression de lecture en haut de la page.
export function LandingScrollProgress() {
  const barRef = useRef(null)

  useEffect(() => {
    if (prefersReducedMotion()) return undefined
    let frame = 0
    const update = () => {
      frame = 0
      const doc = document.documentElement
      const max = doc.scrollHeight - window.innerHeight
      const ratio = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0
      if (barRef.current) barRef.current.style.transform = `scaleX(${ratio})`
    }
    const onScroll = () => { if (!frame) frame = window.requestAnimationFrame(update) }
    update()
    window.addEventListener("scroll", onScroll, { passive: true })
    window.addEventListener("resize", onScroll)
    return () => {
      window.removeEventListener("scroll", onScroll)
      window.removeEventListener("resize", onScroll)
      if (frame) window.cancelAnimationFrame(frame)
    }
  }, [])

  return <div className="kora-lp-scroll-progress" aria-hidden="true"><span ref={barRef} /></div>
}

// Bouton d'essai fixé en bas de l'écran sur mobile, visible une fois le haut
// de page dépassé et masqué quand les tarifs ou l'appel final sont à l'écran.
export function LandingStickyTrialCta() {
  const navigate = useNavigate()
  const { language } = useI18n()
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    if (!("IntersectionObserver" in window)) return undefined
    const hero = document.getElementById("kora-hero-title")
    const targets = ["pricing", "orientation-title"].map((id) => document.getElementById(id)).filter(Boolean)
    const state = { heroVisible: true, targetVisible: new Set() }
    const refresh = () => setVisible(!state.heroVisible && state.targetVisible.size === 0)

    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.target === hero) state.heroVisible = entry.isIntersecting
        else if (entry.isIntersecting) state.targetVisible.add(entry.target)
        else state.targetVisible.delete(entry.target)
      }
      refresh()
    }, { threshold: 0 })

    if (hero) observer.observe(hero)
    targets.forEach((target) => observer.observe(target))
    return () => observer.disconnect()
  }, [])

  return (
    <div className={"kora-lp-sticky-cta" + (visible ? " is-visible" : "")} aria-hidden={!visible}>
      <button type="button" tabIndex={visible ? 0 : -1} onClick={() => navigate("/register?role=manager")}>
        {language === "en" ? "Start the free 30-day trial" : "Essai gratuit 30 jours"}
        <ArrowRight size={18} aria-hidden="true" />
      </button>
    </div>
  )
}
