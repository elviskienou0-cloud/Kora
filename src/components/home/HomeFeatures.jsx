import { useRef } from "react"
import { BarChart3, EyeOff, Link2, MessagesSquare, Users } from "lucide-react"
import { useI18n } from "@/i18n/kora-i18n.jsx"
import Reveal from "./Reveal.jsx"
import useSpotlight from "./useSpotlight.js"

// Avantages concrets, tous disponibles aujourd'hui dans KORA : le 0 % de
// commission en grand à gauche, les autres fonctions en liste à droite.
export default function HomeFeatures() {
  const { language } = useI18n()
  const en = language === "en"
  const listRef = useRef(null)
  useSpotlight(listRef)
  const items = en
    ? [
        [Link2, "A profile you can share", "Each talent gets a public page with gallery and portfolio, ready to send to a client.", ""],
        [EyeOff, "Your fee, your choice", "Show the daily rate or keep it on request.", ""],
        [MessagesSquare, "Structured requests and chat", "Dates, location, budget and messages in the same thread, instead of scattered calls.", ""],
        [BarChart3, "Analytics and reports", "Talent performance, PDF and Excel exports.", "Business"],
        [Users, "Your team", "Invite collaborators and choose what they can see.", "Business"],
      ]
    : [
        [Link2, "Une fiche à partager", "Chaque talent a sa page publique avec galerie et portfolio, prête à envoyer à un client.", ""],
        [EyeOff, "Votre cachet, votre choix", "Affichez le tarif journalier ou laissez-le sur demande.", ""],
        [MessagesSquare, "Demandes et messagerie", "Dates, lieu, budget et messages dans un même fil, au lieu d'appels dispersés.", ""],
        [BarChart3, "Analyses et rapports", "Performances des talents, exports PDF et Excel.", "Business"],
        [Users, "Votre équipe", "Invitez des collaborateurs et choisissez ce qu'ils voient.", "Business"],
      ]

  return (
    <section className="kh-section kh-features kh-dark" aria-labelledby="kh-features-title">
      <div className="kh-container">
        <Reveal className="kh-head kh-head-split">
          <div>
            <p className="kh-eyebrow">{en ? "Why managers choose KORA" : "Pourquoi KORA"}</p>
            <h2 id="kh-features-title" className="kh-title">{en ? <>Everything you need to represent your <em className="kh-accent">talents</em>.</> : <>Tout pour représenter vos <em className="kh-accent">talents</em>, rien de superflu.</>}</h2>
          </div>
          <p className="kh-lead">{en ? "Every feature below already exists in KORA. The last two come with the Business plan." : "Chaque fonction ci-dessous existe déjà dans KORA. Les deux dernières sont incluses dans la formule Business."}</p>
        </Reveal>
        <div className="kh-feat-grid">
          <Reveal className="kh-feat-hero">
            <div className="kh-final-rings" aria-hidden="true"><i /><i /><i /></div>
            <p className="kh-feat-big">0<span>%</span></p>
            <h3>{en ? "commission on your bookings" : "de commission sur vos prestations"}</h3>
            <p>{en ? "KORA charges a monthly subscription only. You set and collect your fees directly with your clients." : "KORA facture uniquement un abonnement mensuel. Vous fixez et encaissez vos cachets directement avec vos clients."}</p>
          </Reveal>
          <ul className="kh-feat-list" ref={listRef}>
            {items.map(([Icon, title, text, plan], index) => (
              <Reveal as="li" key={title} className="kh-feat-row" delay={index * 0.06} data-spot>
                <span className="kh-feat-icon"><Icon size={20} aria-hidden="true" /></span>
                <div className="kh-feat-text">
                  <h3>{title}{plan ? <span className="kh-feat-tag">{plan}</span> : null}</h3>
                  <p>{text}</p>
                </div>
              </Reveal>
            ))}
          </ul>
        </div>
      </div>
    </section>
  )
}
