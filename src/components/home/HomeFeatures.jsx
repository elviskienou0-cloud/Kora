import { useRef } from "react"
import { BarChart3, EyeOff, Link2, MessagesSquare, Percent, Users } from "lucide-react"
import { useI18n } from "@/i18n/kora-i18n.jsx"
import Reveal from "./Reveal.jsx"
import useSpotlight from "./useSpotlight.js"

// Avantages concrets, tous disponibles aujourd'hui dans KORA.
export default function HomeFeatures() {
  const { language } = useI18n()
  const en = language === "en"
  const bentoRef = useRef(null)
  useSpotlight(bentoRef)
  const items = en
    ? [
        [Link2, "A profile you can share", "Each talent gets a public page with gallery and portfolio, ready to send to a client.", "wide"],
        [Percent, "0% commission", "KORA charges a monthly subscription only. Your fees stay yours.", ""],
        [EyeOff, "Your fee, your choice", "Show the daily rate or keep it on request.", ""],
        [MessagesSquare, "Structured requests and chat", "Dates, location, budget and messages in the same thread, instead of scattered calls.", ""],
        [BarChart3, "Analytics and reports", "Business plan: talent performance, PDF and Excel exports.", ""],
        [Users, "Your team", "Business plan: invite collaborators and choose what they can see.", "wide"],
      ]
    : [
        [Link2, "Une fiche à partager", "Chaque talent a sa page publique avec galerie et portfolio, prête à envoyer à un client.", "wide"],
        [Percent, "0 % de commission", "KORA facture uniquement un abonnement mensuel. Vos cachets restent à vous.", ""],
        [EyeOff, "Votre cachet, votre choix", "Affichez le tarif journalier ou laissez-le sur demande.", ""],
        [MessagesSquare, "Demandes et messagerie", "Dates, lieu, budget et messages dans un même fil, au lieu d'appels dispersés.", ""],
        [BarChart3, "Analyses et rapports", "Formule Business : performances des talents, exports PDF et Excel.", ""],
        [Users, "Votre équipe", "Formule Business : invitez des collaborateurs et choisissez ce qu'ils voient.", "wide"],
      ]

  return (
    <section className="kh-section kh-features kh-dark" aria-labelledby="kh-features-title">
      <div className="kh-container">
        <Reveal className="kh-head kh-head-center">
          <p className="kh-eyebrow">{en ? "Why managers choose KORA" : "Pourquoi KORA"}</p>
          <h2 id="kh-features-title" className="kh-title">{en ? <>Everything you need to represent your <em className="kh-accent">talents</em>.</> : <>Tout pour représenter vos <em className="kh-accent">talents</em>, rien de superflu.</>}</h2>
        </Reveal>
        <div className="kh-bento" ref={bentoRef}>
          {items.map(([Icon, title, text, size], index) => (
            <Reveal key={title} className={`kh-bento-item ${size === "wide" ? "is-wide" : ""}`} delay={(index % 3) * 0.08} data-spot>
              <span className="kh-bento-icon"><Icon size={22} aria-hidden="true" /></span>
              <h3>{title}</h3>
              <p>{text}</p>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  )
}
