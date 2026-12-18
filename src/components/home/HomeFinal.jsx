import { useNavigate } from "react-router-dom"
import { ArrowRight, Check, Search } from "lucide-react"
import { useI18n } from "@/i18n/kora-i18n.jsx"
import Reveal from "./Reveal.jsx"

// Deux portes de sortie côte à côte : manager (carte noire) et client (carte claire).
export default function HomeFinal() {
  const navigate = useNavigate()
  const { language } = useI18n()
  const en = language === "en"
  const points = en
    ? ["30-day free trial, no payment", "0% commission on your bookings", "Subscription paid by SasPay"]
    : ["Essai gratuit de 30 jours, sans paiement", "0 % de commission sur vos prestations", "Abonnement réglé par SasPay"]

  return (
    <section className="kh-final kh-light" aria-labelledby="orientation-title">
      <div className="kh-container kh-final-grid">
        <Reveal className="kh-final-card">
          <div className="kh-final-rings" aria-hidden="true"><i /><i /><i /></div>
          <p className="kh-eyebrow">{en ? "For managers" : "Pour les managers"}</p>
          <h2 id="orientation-title" className="kh-final-title">{en ? <>Your talents are ready. Give them their <em className="kh-accent">stage</em>.</> : <>Vos talents sont prêts. Donnez-leur leur <em className="kh-accent">scène</em>.</>}</h2>
          <ul className="kh-final-points">
            {points.map((point) => <li key={point}><Check size={16} aria-hidden="true" />{point}</li>)}
          </ul>
          <button type="button" className="kh-btn kh-btn-gold kh-btn-lg" onClick={() => navigate("/register?role=manager")}>
            {en ? "Create my manager space" : "Créer mon espace manager"} <ArrowRight size={18} aria-hidden="true" />
          </button>
        </Reveal>
        <Reveal className="kh-client-card" delay={0.1}>
          <span className="kh-client-icon"><Search size={22} aria-hidden="true" /></span>
          <p className="kh-eyebrow">{en ? "For clients" : "Pour les clients"}</p>
          <h3>{en ? "Looking for a talent?" : "Vous cherchez un talent ?"}</h3>
          <p>{en ? "Browse published profiles, contact their manager and send a booking request, free of charge." : "Parcourez les profils publiés, contactez leur manager et envoyez une demande de réservation, gratuitement."}</p>
          <button type="button" className="kh-btn kh-btn-outline" onClick={() => navigate("/categories")}>
            {en ? "Browse categories" : "Parcourir les catégories"}
          </button>
        </Reveal>
      </div>
    </section>
  )
}
