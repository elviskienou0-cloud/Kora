import { useEffect, useState } from "react"
import { supabase } from "@/lib/supabase"
import { useI18n } from "@/i18n/kora-i18n.jsx"
import { useInView } from "./Reveal.jsx"

function CountUp({ value, active }) {
  const [shown, setShown] = useState(0)
  useEffect(() => {
    if (!active) return undefined
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { setShown(value); return undefined }
    let frame = 0
    const start = performance.now()
    const run = (now) => {
      const t = Math.min(1, (now - start) / 1200)
      setShown(Math.round(value * (1 - Math.pow(1 - t, 3))))
      if (t < 1) frame = requestAnimationFrame(run)
    }
    frame = requestAnimationFrame(run)
    return () => cancelAnimationFrame(frame)
  }, [value, active])
  return <>{new Intl.NumberFormat("fr-FR").format(shown)}</>
}

// Chiffres vrais uniquement : règles commerciales et données lues en base.
export default function HomeFacts() {
  const { language } = useI18n()
  const en = language === "en"
  const [ref, inView] = useInView({ threshold: 0.4 })
  const [minPrice, setMinPrice] = useState(null)
  const [categories, setCategories] = useState(null)

  useEffect(() => {
    let mounted = true
    supabase.from("plans").select("price").eq("is_active", true).gt("price", 0).order("price").limit(1)
      .then(({ data }) => { if (mounted && data?.[0]) setMinPrice(Number(data[0].price)) })
    supabase.from("categories").select("id", { count: "exact", head: true }).eq("is_active", true)
      .then(({ count }) => { if (mounted && Number.isFinite(count) && count > 0) setCategories(count) })
    return () => { mounted = false }
  }, [])

  const facts = [
    [0, "%", en ? "KORA commission on your fees" : "de commission KORA sur vos cachets"],
    [30, en ? " days" : " jours", en ? "free trial, no payment" : "d'essai gratuit, sans paiement"],
    minPrice ? [minPrice, " FCFA", en ? "per month, first paid plan" : "par mois, première formule payante"] : null,
    categories ? [categories, "", en ? "talent categories" : "catégories de talents"] : null,
  ].filter(Boolean)

  return (
    <section className="kh-facts" ref={ref} aria-label={en ? "KORA in figures" : "KORA en chiffres"}>
      <div className="kh-container kh-facts-grid">
        {facts.map(([value, unit, label]) => (
          <div key={label} className="kh-fact">
            <p className="kh-fact-value"><CountUp value={value} active={inView} />{unit}</p>
            <p className="kh-fact-label">{label}</p>
          </div>
        ))}
      </div>
    </section>
  )
}
