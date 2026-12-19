import { useEffect, useLayoutEffect, useState } from "react"
import { Link } from "react-router-dom"
import { ArrowRight } from "lucide-react"
import { supabase } from "@/lib/supabase"
import { removeLandingPrerender } from "@/lib/landingPrerender.js"
import { LanguageSwitcher, useI18n } from "@/i18n/kora-i18n.jsx"
import LandingView, { SIGNUP_PATH } from "@/pages/landing/LandingView.jsx"

const META = {
  fr: {
    title: "KORA | Vos talents et leurs réservations, 30 jours gratuits",
    description: "Managers de talents au Burkina Faso : une fiche pro par talent, un lien à partager, les demandes de réservation au même endroit. 0 % de commission.",
  },
  en: {
    title: "KORA | Your talents and their bookings, 30 days free",
    description: "Talent managers in Burkina Faso: a professional profile per talent, one link to share, booking requests in one place. 0% commission.",
  },
}

// Bouton d'inscription fixé en bas de l'écran sur téléphone, visible une fois
// le haut de page dépassé et masqué quand le dernier appel est à l'écran.
function StickyCta({ en }) {
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const hero = document.querySelector(".kl-hero")
    const final = document.querySelector(".kl-final")
    if (!hero || !final || !("IntersectionObserver" in window)) return undefined
    const state = { hero: true, final: false }
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.target === hero) state.hero = entry.isIntersecting
        if (entry.target === final) state.final = entry.isIntersecting
      })
      setVisible(!state.hero && !state.final)
    })
    observer.observe(hero)
    observer.observe(final)
    return () => observer.disconnect()
  }, [])

  return (
    <div className={`kl-sticky${visible ? " is-visible" : ""}`} aria-hidden={!visible}>
      <Link to={SIGNUP_PATH} className="kl-cta" tabIndex={visible ? 0 : -1}>
        {en ? "Create my manager space" : "Créer mon espace manager"}
        <ArrowRight size={18} aria-hidden="true" />
      </Link>
    </div>
  )
}

// Landing publique destinée aux managers de talents.
export default function Landing() {
  const { language } = useI18n()
  const en = language === "en"
  const [plans, setPlans] = useState([])

  // Avant les effets des enfants : le bouton fixe doit observer la vraie page,
  // pas la copie pré-rendue qui va disparaître.
  useLayoutEffect(() => {
    removeLandingPrerender()
  }, [])

  useEffect(() => {
    let mounted = true
    supabase
      .from("plans")
      .select("id, name, price, talent_limit, trial_days, features")
      .eq("is_active", true)
      .then(({ data, error }) => {
        if (!mounted) return
        if (error) console.warn("KORA: formules indisponibles", error)
        setPlans(error ? [] : data || [])
      })
    return () => { mounted = false }
  }, [])

  useEffect(() => {
    const meta = META[language] || META.fr
    const descriptionTag = document.querySelector('meta[name="description"]')
    const previousTitle = document.title
    const previousDescription = descriptionTag?.content
    document.title = meta.title
    if (descriptionTag) descriptionTag.content = meta.description
    return () => {
      document.title = previousTitle
      if (descriptionTag && previousDescription) descriptionTag.content = previousDescription
    }
  }, [language])

  return (
    <>
      <LandingView en={en} plans={plans} languageControl={<LanguageSwitcher compact className="kl-lang" />} />
      <StickyCta en={en} />
    </>
  )
}
