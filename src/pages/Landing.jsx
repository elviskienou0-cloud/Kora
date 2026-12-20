import { useEffect } from "react"
import LandingHeader from "@/components/landing/LandingHeader"
import LandingFooter from "@/components/landing/LandingFooter"
import HomeHero from "@/components/home/HomeHero.jsx"
import HomeCategories from "@/components/home/HomeCategories.jsx"
import HomeSteps from "@/components/home/HomeSteps.jsx"
import HomeFeatures from "@/components/home/HomeFeatures.jsx"
import HomeTalents from "@/components/home/HomeTalents.jsx"
import HomePricing from "@/components/home/HomePricing.jsx"
import HomeFaq from "@/components/home/HomeFaq.jsx"
import HomeFinal from "@/components/home/HomeFinal.jsx"
import HomeApp from "@/components/home/HomeApp.jsx"
import { LandingScrollProgress, LandingStickyTrialCta } from "@/components/home/HomeMotion.jsx"
import CursorGlow from "@/components/home/CursorGlow.jsx"
import { useI18n } from "@/i18n/kora-i18n.jsx"
import "@/styles/kora-home.css"

// Page d'accueil publique, orientée conversion des managers de talents.
export default function Landing() {
  const { language } = useI18n()

  useEffect(() => {
    const root = document.documentElement
    const previous = root.style.scrollBehavior
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    root.style.scrollBehavior = reduce ? "auto" : "smooth"
    if (!window.location.hash) window.scrollTo({ top: 0, behavior: "auto" })
    else window.setTimeout(() => document.querySelector(window.location.hash)?.scrollIntoView(), 400)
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
    <div id="top" className="kh-page">
      <LandingScrollProgress />
      <CursorGlow />
      <LandingHeader />
      <main>
        <HomeHero />
        <HomeCategories />
        <HomeSteps />
        <HomeFeatures />
        <HomeTalents />
        <HomePricing />
        <HomeApp />
        <HomeFaq />
        <HomeFinal />
      </main>
      <LandingFooter />
      <LandingStickyTrialCta />
    </div>
  )
}
