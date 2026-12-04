import { useNavigate } from "react-router-dom"
import { ArrowRight, BriefcaseBusiness, Search, Users, ShieldCheck, MessageCircle, FolderKanban } from "lucide-react"
import { KButton } from "@/components/ui/KButton"
import { useI18n } from "@/i18n/kora-i18n.jsx"

export default function LandingHero() {
  const navigate = useNavigate()
  const { language } = useI18n()
  const en = language === "en"

  return (
    <section className="kora-landing-hero kora-spotlight-hero kora-final-hero kora-hero-animated" aria-labelledby="kora-hero-title">
      <div className="kora-spotlight-beams" aria-hidden="true"><i /><i /><i /></div>
      <div className="kora-final-hero-grid">
        <div className="kora-final-hero-copy">
          <p className="kora-spotlight-pill"><span />{en ? "For talent managers" : "Pour les managers de talents"}</p>
          <h1 id="kora-hero-title">
            {en
              ? "Your talents deserve a professional showcase."
              : "Vos talents méritent une vitrine pro."}
          </h1>
          <p className="kora-hero-description">
            {en
              ? "Present your talents, receive clients' booking requests in one place and follow every collaboration. You keep 100% of your fees."
              : "Présentez vos talents, recevez les demandes de réservation des clients au même endroit et suivez chaque collaboration. Vous gardez 100 % de vos cachets."}
          </p>
          <div className="kora-spotlight-actions kora-final-hero-actions">
            <KButton size="lg" arrow onClick={() => navigate("/register?role=manager")} className="kora-spotlight-primary">
              {en ? "Start the 30-day free trial" : "Commencer l'essai gratuit de 30 jours"}
            </KButton>
            <button type="button" onClick={() => navigate("/categories")} className="kora-spotlight-secondary">
              {en ? "I'm looking for a talent" : "Je cherche un talent"} <ArrowRight size={17} aria-hidden="true" />
            </button>
          </div>
          <div className="kora-spotlight-proof">
            <span><ShieldCheck aria-hidden="true" />{en ? "No payment for the trial" : "Essai sans paiement"}</span>
            <span><BriefcaseBusiness aria-hidden="true" />{en ? "0% KORA commission" : "0 % de commission KORA"}</span>
            <span><MessageCircle aria-hidden="true" />{en ? "Secure SasPay payment" : "Paiement sécurisé SasPay"}</span>
          </div>
        </div>

        <div className="kora-phone-stage" aria-label={en ? "Preview of the KORA manager space" : "Aperçu de l'espace manager KORA"}>
          <div className="kora-phone-glow" aria-hidden="true" />
          <div className="kora-phone-frame">
            <div className="kora-phone-camera" aria-hidden="true" />
            <div className="kora-phone-screen">
              <div className="kora-phone-status"><span>KORA</span><span>9:41</span></div>
              <div className="kora-phone-brand"><span className="kora-phone-mark">K</span><strong>KORA</strong><span className="kora-phone-language">FR</span></div>
              <div className="kora-phone-welcome">
                <small>{en ? "MANAGER SPACE" : "ESPACE MANAGER"}</small>
                <h2>{en ? "Booking requests" : "Demandes reçues"}</h2>
                <p>{en ? "Type of service, dates, location and budget, in one place." : "Prestation, dates, lieu et budget, au même endroit."}</p>
              </div>
              <div className="kora-phone-search"><Search size={15} /><span>{en ? "Search your requests" : "Rechercher une demande"}</span></div>
              <div className="kora-phone-section-title"><strong>{en ? "Your tools" : "Vos outils"}</strong><span>{en ? "Trial · 30 days" : "Essai · 30 jours"}</span></div>
              <div className="kora-phone-category-grid">
                <div><span><Users size={17}/></span><small>{en ? "Talents" : "Talents"}</small></div>
                <div><span><FolderKanban size={17}/></span><small>{en ? "Requests" : "Demandes"}</small></div>
                <div><span><MessageCircle size={17}/></span><small>{en ? "Messages" : "Messages"}</small></div>
                <div><span><BriefcaseBusiness size={17}/></span><small>{en ? "Projects" : "Projets"}</small></div>
              </div>
              <div className="kora-phone-toast" aria-hidden="true">
                <span className="kora-phone-toast-dot" />
                <span><strong>{en ? "New request" : "Nouvelle demande"}</strong><small>{en ? "A client wants to book a talent" : "Un client souhaite réserver un talent"}</small></span>
              </div>
              <div className="kora-phone-bottom">
                <span className="is-active"><FolderKanban size={16}/><small>{en ? "Requests" : "Demandes"}</small></span>
                <span><Users size={16}/><small>{en ? "Account" : "Compte"}</small></span>
              </div>
            </div>
          </div>
          <div className="kora-phone-caption"><span />{en ? "KORA, in your pocket" : "KORA, partout avec vous"}</div>
        </div>
      </div>
    </section>
  )
}
