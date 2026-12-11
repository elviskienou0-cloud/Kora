import { useNavigate } from "react-router-dom"
import { ArrowRight, BadgeCheck, ShieldCheck, Wallet } from "lucide-react"
import { useI18n } from "@/i18n/kora-i18n.jsx"

// Haut de page éditorial : titre serif animé mot par mot, aperçu « feed »
// générique (aucun nom, chiffre ou avis inventé).
export default function HomeHero() {
  const navigate = useNavigate()
  const { language } = useI18n()
  const en = language === "en"

  const words = en
    ? [["Your", false], ["talents", false], ["deserve", false], ["a", false], ["professional", true], ["showcase.", true]]
    : [["Vos", false], ["talents", false], ["méritent", false], ["une", false], ["vitrine", true], ["pro.", true]]

  return (
    <section className="kh-hero" aria-labelledby="kora-hero-title">
      <div className="kh-hero-rule" aria-hidden="true" />
      <div className="kh-hero-glow" aria-hidden="true" />
      <div className="kh-container kh-hero-grid">
        <div className="kh-hero-copy">
          <p className="kh-pill kh-enter" style={{ "--kh-i": 0 }}>
            <span className="kh-pill-dot" />{en ? "For talent managers · Burkina Faso & West Africa" : "Pour les managers de talents · Burkina Faso et Afrique de l'Ouest"}
          </p>
          <h1 id="kora-hero-title" className="kh-hero-title">
            {words.map(([word, gold], index) => (
              <span key={word + index}>
                <span className="kh-word" style={{ "--kh-i": index + 1 }}>
                  <span className={gold ? "kh-gold-text" : undefined}>{word}</span>
                </span>{index < words.length - 1 ? " " : ""}
              </span>
            ))}
          </h1>
          <p className="kh-hero-lead kh-enter" style={{ "--kh-i": 7 }}>
            {en
              ? "Present your talents, receive clients' booking requests in one place and follow every collaboration. You keep 100% of your fees."
              : "Présentez vos talents, recevez les demandes de réservation des clients au même endroit et suivez chaque collaboration. Vous gardez 100 % de vos cachets."}
          </p>
          <div className="kh-hero-actions kh-enter" style={{ "--kh-i": 8 }}>
            <button type="button" className="kh-btn kh-btn-gold" onClick={() => navigate("/register?role=manager")}>
              {en ? "Start the 30-day free trial" : "Commencer l'essai gratuit de 30 jours"}
              <ArrowRight size={18} aria-hidden="true" />
            </button>
            <button type="button" className="kh-btn kh-btn-ghost" onClick={() => navigate("/categories")}>
              {en ? "I'm looking for a talent" : "Je cherche un talent"}
            </button>
          </div>
          <ul className="kh-proof kh-enter" style={{ "--kh-i": 9 }}>
            <li><ShieldCheck aria-hidden="true" />{en ? "No payment for the trial" : "Essai sans paiement"}</li>
            <li><Wallet aria-hidden="true" />{en ? "0% commission" : "0 % de commission"}</li>
            <li><BadgeCheck aria-hidden="true" />{en ? "Secure SasPay payment" : "Paiement SasPay sécurisé"}</li>
          </ul>
        </div>

        <div className="kh-stage kh-enter" style={{ "--kh-i": 6 }} role="img" aria-label={en ? "Illustration of a talent profile on KORA" : "Illustration d'une fiche talent sur KORA"}>
          <div className="kh-stage-row" aria-hidden="true">
            <span className="kh-stage-dot">K</span>
            <span className="kh-stage-lines"><i /><i /></span>
          </div>
          <div className="kh-stage-grid" aria-hidden="true">
            <span className="kh-stage-tile" /><span className="kh-stage-tile" /><span className="kh-stage-tile" />
            <span className="kh-stage-tile" /><span className="kh-stage-tile" /><span className="kh-stage-tile" />
          </div>
          <div className="kh-stage-bar" aria-hidden="true">
            <span className="kh-stage-chip is-fill">{en ? "Portfolio" : "Portfolio"}</span>
            <span className="kh-stage-chip">{en ? "Fee on request" : "Cachet sur demande"}</span>
          </div>
        </div>
      </div>
      <a href="#kh-steps" className="kh-scroll-hint" aria-label={en ? "Scroll to how it works" : "Descendre vers le fonctionnement"}><span /></a>
    </section>
  )
}
