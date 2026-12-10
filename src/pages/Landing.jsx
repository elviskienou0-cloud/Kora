import { useEffect, useRef, useState } from "react"
import "@fontsource/inter/latin-400.css"
import "@fontsource/inter/latin-500.css"
import "@fontsource/inter/latin-600.css"
import "@fontsource/sora/latin-600.css"
import "@fontsource/sora/latin-700.css"
import "@/styles/kora-landing.css"
import { supabase } from "@/lib/supabase"
import {
  LandingFaq, LandingFinal, LandingFooter, LandingHeader, LandingHero, LandingMarquee,
  LandingPricing, LandingSticky, LandingStory, LandingZero, PLAN_ORDER, useLandingLang,
} from "@/components/kl/LandingSections.jsx"

// Page d'accueil publique : convertir les managers de talents (essai gratuit),
// les organisateurs passent au second plan. Tarifs, essai et catégories lus en base.
export default function Landing() {
  const { en } = useLandingLang()
  const rootRef = useRef(null)
  const heroCtaRef = useRef(null)
  const finalRef = useRef(null)
  const [plans, setPlans] = useState([])
  const [categories, setCategories] = useState([])
  const [loading, setLoading] = useState(true)
  const [sticky, setSticky] = useState(false)

  useEffect(() => {
    let mounted = true
    supabase
      .from("plans")
      .select("id, name, price, currency, talent_limit, trial_days, features, is_active")
      .eq("is_active", true)
      .then(({ data, error }) => {
        if (!mounted) return
        const rows = (error ? [] : data || []).filter((plan) => PLAN_ORDER.includes(String(plan.id).toUpperCase()))
        rows.sort((a, b) => PLAN_ORDER.indexOf(String(a.id).toUpperCase()) - PLAN_ORDER.indexOf(String(b.id).toUpperCase()))
        setPlans(rows)
        setLoading(false)
      })
    supabase
      .from("categories")
      .select("name")
      .eq("is_active", true)
      .order("name", { ascending: true })
      .then(({ data, error }) => {
        if (mounted && !error) setCategories((data || []).map((row) => String(row.name || "").trim()).filter(Boolean))
      })
    return () => { mounted = false }
  }, [])

  const trialDays = Number(plans.find((plan) => String(plan.id).toUpperCase() === "FREE")?.trial_days) || null

  // Apparition au défilement ; sans observateur ou avec « réduire les animations », tout reste visible.
  useEffect(() => {
    const root = rootRef.current
    if (!root || !("IntersectionObserver" in window) || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return undefined
    root.classList.add("is-ready")
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-in")
          observer.unobserve(entry.target)
        }
      })
    }, { rootMargin: "0px 0px -10% 0px" })
    root.querySelectorAll(".kl-reveal:not(.is-in)").forEach((node) => observer.observe(node))
    return () => observer.disconnect()
  }, [loading])

  // Bouton fixe sur mobile : visible entre le haut de page et l'appel final.
  useEffect(() => {
    if (!("IntersectionObserver" in window)) return undefined
    const state = { hero: true, final: false }
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.target === heroCtaRef.current) state.hero = entry.isIntersecting
        if (entry.target === finalRef.current) state.final = entry.isIntersecting
      })
      setSticky(!state.hero && !state.final)
    })
    if (heroCtaRef.current) observer.observe(heroCtaRef.current)
    if (finalRef.current) observer.observe(finalRef.current)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    const trial = trialDays ? (en ? `${trialDays}-day free trial` : `essai gratuit de ${trialDays} jours`) : (en ? "free trial" : "essai gratuit")
    const title = en ? `KORA | Manage your talents and their bookings, ${trial}` : `KORA | Gérez vos talents et leurs réservations, ${trial}`
    const description = en
      ? "Talent managers in Burkina Faso: a profile for each artist, complete booking requests and one chat per client. 0% commission."
      : "Managers de talents au Burkina Faso : une fiche par artiste, des demandes de réservation complètes et une messagerie par client. 0 % de commission."
    const tag = document.querySelector('meta[name="description"]')
    const previous = { title: document.title, description: tag?.content }
    document.title = title
    if (tag) tag.content = description
    return () => {
      document.title = previous.title
      if (tag && previous.description) tag.content = previous.description
    }
  }, [en, trialDays])

  return (
    <div ref={rootRef} className="kl" data-i18n-ignore lang={en ? "en" : "fr"}>
      <LandingHeader />
      <main>
        <LandingHero trialDays={trialDays} ctaRef={heroCtaRef} />
        <LandingMarquee categories={categories} />
        <LandingStory />
        <LandingZero trialDays={trialDays} />
        <LandingPricing plans={plans} loading={loading} />
        <LandingFaq trialDays={trialDays} />
        <LandingFinal trialDays={trialDays} finalRef={finalRef} />
      </main>
      <LandingFooter />
      <LandingSticky visible={sticky} />
    </div>
  )
}
