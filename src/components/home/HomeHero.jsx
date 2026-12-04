import { useEffect, useRef } from "react"
import { useNavigate } from "react-router-dom"
import { ArrowRight, BadgeCheck, CalendarDays, MapPin, MessageCircle, ShieldCheck, Wallet } from "lucide-react"
import { useI18n } from "@/i18n/kora-i18n.jsx"

// Haut de page : titre animé mot par mot, cartes d'interface qui flottent et
// suivent légèrement la souris. Les cartes sont des illustrations génériques
// (aucun nom, chiffre ou avis inventé).
export default function HomeHero() {
  const navigate = useNavigate()
  const { language } = useI18n()
  const en = language === "en"
  const stageRef = useRef(null)

  useEffect(() => {
    const stage = stageRef.current
    if (!stage || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return undefined
    if (window.matchMedia("(pointer: coarse)").matches) return undefined
    let frame = 0
    const onMove = (event) => {
      if (frame) return
      frame = window.requestAnimationFrame(() => {
        frame = 0
        const rect = stage.getBoundingClientRect()
        const x = (event.clientX - rect.left) / rect.width - 0.5
        const y = (event.clientY - rect.top) / rect.height - 0.5
        stage.style.setProperty("--mx", x.toFixed(3))
        stage.style.setProperty("--my", y.toFixed(3))
      })
    }
    window.addEventListener("pointermove", onMove, { passive: true })
    return () => {
      window.removeEventListener("pointermove", onMove)
      if (frame) window.cancelAnimationFrame(frame)
    }
  }, [])

  const words = en
    ? [["Your", false], ["talents", false], ["deserve", false], ["a", false], ["professional", true], ["showcase.", true]]
    : [["Vos", false], ["talents", false], ["méritent", false], ["une", false], ["vitrine", true], ["pro.", true]]

  return (
    <section className="kh-hero" aria-labelledby="kora-hero-title">
      <div className="kh-aurora" aria-hidden="true"><i /><i /><i /></div>
      <div className="kh-grain" aria-hidden="true" />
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

        <div className="kh-stage" ref={stageRef} aria-label={en ? "Illustration of the KORA manager space" : "Illustration de l'espace manager KORA"} role="img">
          <div className="kh-orbit" aria-hidden="true" />
          <article className="kh-card kh-card-profile" aria-hidden="true">
            <div className="kh-card-cover" />
            <div className="kh-card-body">
              <span className="kh-avatar">K</span>
              <div>
                <p className="kh-card-title">{en ? "Your talent" : "Votre talent"}</p>
                <p className="kh-card-sub">{en ? "Public profile · shareable link" : "Fiche publique · lien partageable"}</p>
              </div>
            </div>
            <div className="kh-chips"><span>{en ? "Portfolio" : "Portfolio"}</span><span>{en ? "Fee hidden" : "Cachet masqué"}</span><span><MapPin size={12} aria-hidden="true" />{en ? "City" : "Ville"}</span></div>
          </article>

          <article className="kh-card kh-card-request" aria-hidden="true">
            <p className="kh-card-kicker"><span className="kh-live-dot" />{en ? "New request" : "Nouvelle demande"}</p>
            <div className="kh-fields">
              <p><CalendarDays size={14} aria-hidden="true" />{en ? "Dates" : "Dates"}<i /></p>
              <p><MapPin size={14} aria-hidden="true" />{en ? "Location" : "Lieu"}<i /></p>
              <p><Wallet size={14} aria-hidden="true" />{en ? "Budget" : "Budget"}<i /></p>
            </div>
            <div className="kh-card-actions"><span>{en ? "Accept" : "Accepter"}</span><span>{en ? "Reply" : "Répondre"}</span></div>
          </article>

          <article className="kh-card kh-card-chat" aria-hidden="true">
            <p className="kh-card-kicker"><MessageCircle size={14} aria-hidden="true" />{en ? "Messages" : "Messagerie"}</p>
            <div className="kh-bubble kh-bubble-in"><i /><i /></div>
            <div className="kh-bubble kh-bubble-out"><i /></div>
            <div className="kh-typing"><span /><span /><span /></div>
          </article>
        </div>
      </div>
      <a href="#kh-steps" className="kh-scroll-hint" aria-label={en ? "Scroll to how it works" : "Descendre vers le fonctionnement"}><span /></a>
    </section>
  )
}
