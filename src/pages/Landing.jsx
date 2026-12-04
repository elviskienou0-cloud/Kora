import { useEffect } from "react"
import LandingHero from "@/components/landing/LandingHero"
import LandingFooter from "@/components/landing/LandingFooter"
import LandingHeader from "@/components/landing/LandingHeader"
import LandingProcess from "@/components/landing/LandingProcess"
import LandingManifesto from "@/components/landing/LandingManifesto"
import LandingCategories from "@/components/landing/LandingCategories"
import LandingWhy from "@/components/landing/LandingWhy"
import LandingPricing from "@/components/landing/LandingPricing"
import LandingOrientation from "@/components/landing/LandingOrientation"
import LandingManagerFaq from "@/components/landing/LandingManagerFaq"
import { LandingScrollProgress, LandingStickyTrialCta } from "@/components/landing/LandingMotion.jsx"
import { useI18n } from "@/i18n/kora-i18n.jsx"
import "@/styles/landing-v2.css"
import "@/styles/landing-motion.css"
import "@/styles/landing-refresh.css"
import "@/styles/landing-spotlight.css"
import "@/styles/landing-final.css"

export default function Landing() {
  const { language } = useI18n()

  useEffect(() => {
    const root = document.documentElement
    const previous = root.style.scrollBehavior
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    root.style.scrollBehavior = reduce ? "auto" : "smooth"
    if (!window.location.hash) window.scrollTo({ top: 0, behavior: "auto" })
    return () => { root.style.scrollBehavior = previous }
  }, [])

  useEffect(() => {
    const meta = {
      fr: {
        title: "KORA | La vitrine professionnelle de vos talents, essai gratuit 30 jours",
        description: "Managers de talents : présentez vos talents, recevez les demandes de réservation des clients et suivez vos collaborations. 0 % de commission, essai gratuit de 30 jours.",
      },
      en: {
        title: "KORA | A professional showcase for your talents, 30-day free trial",
        description: "Talent managers: present your talents, receive clients' booking requests and follow your collaborations. 0% commission, 30-day free trial.",
      },
    }[language]
    const previousTitle = document.title
    const descriptionTag = document.querySelector('meta[name="description"]')
    const previousDescription = descriptionTag?.content
    document.title = meta.title
    if (descriptionTag) descriptionTag.content = meta.description
    return () => {
      document.title = previousTitle
      if (descriptionTag && previousDescription) descriptionTag.content = previousDescription
    }
  }, [language])

  return (
    <div id="top" className="kora-public-shell kora-lp relative flex min-h-screen flex-col">
      <LandingScrollProgress />
      <LandingHeader />
      <main className="relative z-10">
        <LandingHero />
        <LandingManifesto />
        <LandingProcess />
        <LandingCategories />
        <LandingWhy />
        <LandingPricing />
        <LandingManagerFaq />
        <LandingOrientation />
      </main>
      <LandingFooter />
      <LandingStickyTrialCta />
    </div>
  )
}
