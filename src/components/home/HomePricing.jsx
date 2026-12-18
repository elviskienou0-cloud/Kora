import { useEffect, useRef, useState } from "react"
import { useNavigate } from "react-router-dom"
import { toast } from "sonner"
import { Check, Crown, Users } from "lucide-react"
import { supabase } from "@/lib/supabase"
import { useAuth } from "@/lib/AuthContext"
import { useI18n } from "@/i18n/kora-i18n.jsx"
import Reveal, { useInView } from "./Reveal.jsx"
import useSpotlight from "./useSpotlight.js"

const ORDER = ["FREE", "PRO", "BUSINESS"]

// Prix qui défile de 0 à sa valeur quand la carte entre à l'écran.
function CountUp({ value, format }) {
  const [ref, inView] = useInView({ threshold: 0.4 })
  const [shown, setShown] = useState(0)

  useEffect(() => {
    if (!inView) return undefined
    const target = Number(value || 0)
    if (target === 0 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setShown(target)
      return undefined
    }
    let frame = 0
    const start = performance.now()
    const tick = (now) => {
      const progress = Math.min(1, (now - start) / 900)
      setShown(Math.round(target * (1 - Math.pow(1 - progress, 3))))
      if (progress < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [inView, value])

  return <strong ref={ref}>{format(shown)}</strong>
}

// Formules, prix, quotas et fonctionnalités lus dans la table plans.
export default function HomePricing() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const { t, language } = useI18n()
  const en = language === "en"
  const [plans, setPlans] = useState([])
  const [loading, setLoading] = useState(true)
  const plansRef = useRef(null)
  useSpotlight(plansRef, { tilt: true, maxTilt: 6 })

  useEffect(() => {
    let mounted = true
    supabase
      .from("plans")
      .select("id, name, price, currency, talent_limit, trial_days, features, is_active")
      .eq("is_active", true)
      .then(({ data, error }) => {
        if (!mounted) return
        if (error) console.warn("KORA: formules indisponibles", error)
        const rows = (error ? [] : data || []).filter((plan) => ORDER.includes(String(plan.id).toUpperCase()))
        rows.sort((a, b) => ORDER.indexOf(String(a.id).toUpperCase()) - ORDER.indexOf(String(b.id).toUpperCase()))
        setPlans(rows)
        setLoading(false)
      })
    return () => { mounted = false }
  }, [])

  const choose = (plan) => {
    const id = String(plan.id).toUpperCase()
    if (id === "FREE") return navigate("/register?role=manager")
    if (user?.role === "manager") return navigate("/manager/subscription?checkout=" + id)
    if (user) return toast.error(t("landing.managerAccountRequired"))
    try { sessionStorage.setItem("kora_pending_subscription_plan", id) } catch { /* plan transmis dans l'URL */ }
    navigate("/register?role=manager&plan=" + id)
  }

  const money = (value) => new Intl.NumberFormat(en ? "en-GB" : "fr-FR", { maximumFractionDigits: 0 }).format(Number(value || 0))
  const limit = (plan) => {
    if (plan.talent_limit === null || plan.talent_limit === undefined) return en ? "Unlimited talents" : "Talents illimités"
    const n = Number(plan.talent_limit)
    return en ? `Up to ${n} talent${n > 1 ? "s" : ""}` : n === 1 ? "1 talent" : `Jusqu'à ${n} talents`
  }
  const names = { FREE: en ? "Free" : "Gratuit", PRO: "Pro", BUSINESS: "Business" }
  const ctas = { FREE: en ? "Start the free trial" : "Commencer l'essai gratuit", PRO: en ? "Choose Pro" : "Choisir Pro", BUSINESS: en ? "Choose Business" : "Choisir Business" }

  return (
    <section id="pricing" className="kh-section kh-pricing kh-dark" aria-labelledby="kh-pricing-title">
      <div className="kh-container">
        <Reveal className="kh-head kh-head-split">
          <div>
            <p className="kh-eyebrow">{en ? "Pricing" : "Tarifs"}</p>
            <h2 id="kh-pricing-title" className="kh-title">{en ? <>Start <em className="kh-accent">free</em>. Upgrade when you grow.</> : <>Commencez <em className="kh-accent">gratuitement</em>, évoluez quand vous grandissez.</>}</h2>
          </div>
          <div>
            <p className="kh-lead">{en ? "Monthly subscription, no automatic renewal, no commission on your bookings." : "Abonnement mensuel, sans renouvellement automatique ni commission sur vos prestations."}</p>
            <p className="kh-fineprint">{en ? "Paid plans activate automatically once SasPay confirms the payment." : "Les formules payantes s'activent automatiquement dès que SasPay confirme le paiement."}</p>
          </div>
        </Reveal>
        <div className="kh-plans" ref={plansRef} aria-busy={loading}>
          {loading
            ? ORDER.map((id) => <div key={id} className="kh-plan kh-plan-skeleton" aria-hidden="true" />)
            : plans.length === 0
              ? <p className="kh-lead kh-plans-empty">{t("landing.unavailablePlans")}</p>
              : plans.map((plan, index) => {
                const id = String(plan.id).toUpperCase()
                const featured = id === "PRO"
                const price = Number(plan.price || 0)
                const features = Array.isArray(plan.features) ? plan.features.filter((item) => typeof item === "string" && item.trim()) : []
                return (
                  <Reveal key={id} delay={index * 0.1} className="kh-plan-cell">
                  <div className={`kh-plan ${featured ? "is-featured" : ""}`} data-spot>
                    {featured && <span className="kh-plan-badge">{en ? "Recommended" : "Recommandé"}</span>}
                    <h3>{names[id] || plan.name}</h3>
                    <p className="kh-plan-price"><CountUp value={price} format={money} /> <span>FCFA{price > 0 ? (en ? " / 30 days" : " / 30 jours") : ""}</span></p>
                    <p className="kh-plan-note">{Number(plan.trial_days) > 0 ? (en ? `${plan.trial_days}-day free trial` : `${plan.trial_days} jours d'essai offerts`) : (en ? "No automatic renewal" : "Sans renouvellement automatique")}</p>
                    <p className="kh-plan-limit">{plan.talent_limit === null || plan.talent_limit === undefined ? <Crown size={18} aria-hidden="true" /> : <Users size={18} aria-hidden="true" />}{limit(plan)}</p>
                    <ul>
                      {features.map((feature) => <li key={feature}><Check size={16} aria-hidden="true" />{feature}</li>)}
                    </ul>
                    <button type="button" className={`kh-btn ${featured ? "kh-btn-gold" : "kh-btn-outline"}`} onClick={() => choose(plan)}>{ctas[id] || plan.name}</button>
                  </div>
                  </Reveal>
                )
              })}
        </div>
      </div>
    </section>
  )
}
