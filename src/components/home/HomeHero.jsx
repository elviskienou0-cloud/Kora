import { useNavigate } from "react-router-dom"
import { ArrowRight, BadgeCheck, ShieldCheck, Wallet } from "lucide-react"
import { useI18n } from "@/i18n/kora-i18n.jsx"
import KoraStrings from "./KoraStrings.jsx"

// Haut de page « Kora » : titre éditorial et 21 cordes dorées qui vibrent au
// passage du pointeur, comme celles de la kora.
export default function HomeHero() {
  const navigate = useNavigate()
  const { language } = useI18n()
  const en = language === "en"

  const lines = en
    ? [["Your talents", false], ["deserve", false], ["a stage.", true]]
    : [["Vos talents", false], ["méritent", false], ["une scène.", true]]

  return (
    <section className="kh-hero" aria-labelledby="kora-hero-title">
      <KoraStrings className="kh-strings" />
      <div className="kh-hero-vignette" aria-hidden="true" />
      <div className="kh-container kh-hero-inner">
        <p className="kh-kicker kh-enter" style={{ "--kh-i": 0 }}>
          <span className="kh-pill-dot" />{en ? "For talent managers in West Africa" : "Pour les managers de talents en Afrique de l'Ouest"}
        </p>
        <h1 id="kora-hero-title" className="kh-hero-title">
          {lines.map(([line, accent], index) => (
            <span key={line} className="kh-line"><span className={`kh-line-inner ${accent ? "kh-accent" : ""}`} style={{ "--kh-i": index + 1 }}>{line}</span></span>
          ))}
        </h1>
        <p className="kh-hero-lead kh-enter" style={{ "--kh-i": 5 }}>
          {en
            ? "Present your talents, receive clients' booking requests in one place and follow every collaboration. You keep 100% of your fees."
            : "Présentez vos talents, recevez les demandes de réservation des clients au même endroit et suivez chaque collaboration. Vous gardez 100 % de vos cachets."}
        </p>
        <div className="kh-hero-actions kh-enter" style={{ "--kh-i": 6 }}>
          <button type="button" className="kh-btn kh-btn-gold" onClick={() => navigate("/register?role=manager")}>
            {en ? "Start the 30-day free trial" : "Commencer l'essai gratuit de 30 jours"}
            <ArrowRight size={18} aria-hidden="true" />
          </button>
          <button type="button" className="kh-text-link" onClick={() => navigate("/categories")}>
            {en ? "I'm looking for a talent" : "Je cherche un talent"} <ArrowRight size={16} aria-hidden="true" />
          </button>
        </div>
        <ul className="kh-proof kh-enter" style={{ "--kh-i": 7 }}>
          <li><ShieldCheck aria-hidden="true" />{en ? "No payment for the trial" : "Essai sans paiement"}</li>
          <li><Wallet aria-hidden="true" />{en ? "0% commission" : "0 % de commission"}</li>
          <li><BadgeCheck aria-hidden="true" />{en ? "Secure SasPay payment" : "Paiement SasPay sécurisé"}</li>
        </ul>
        <p className="kh-strings-note kh-enter" style={{ "--kh-i": 8 }}>
          {en ? "21 strings, like the kora, the West African harp-lute. Run your pointer or finger across them." : "21 cordes, comme la kora, la harpe-luth d'Afrique de l'Ouest. Passez la souris ou le doigt dessus."}
        </p>
      </div>
      <a href="#kh-story" className="kh-scroll-hint" aria-label={en ? "Scroll down" : "Descendre"}><span /></a>
    </section>
  )
}
