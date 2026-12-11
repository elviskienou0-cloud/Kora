import { BellRing, Handshake, UserRoundPen } from "lucide-react"
import { useI18n } from "@/i18n/kora-i18n.jsx"
import Reveal from "./Reveal.jsx"

// Parcours manager en trois étapes, séquence numérotée.
export default function HomeSteps() {
  const { language } = useI18n()
  const en = language === "en"

  const steps = en
    ? [
        [UserRoundPen, "Create", "Build each talent's profile: photos, portfolio, category, city and fee, which you can hide. Share it with a link."],
        [BellRing, "Receive", "Clients send complete requests: type of service, dates, location and budget. You are notified right away."],
        [Handshake, "Close", "Chat with the client, accept the request and follow the project until delivery and the client's review."],
      ]
    : [
        [UserRoundPen, "Créez", "Montez la fiche de chaque talent : photos, portfolio, catégorie, ville et cachet, que vous pouvez masquer. Partagez-la par lien."],
        [BellRing, "Recevez", "Les clients envoient des demandes complètes : prestation, dates, lieu et budget. Vous êtes notifié tout de suite."],
        [Handshake, "Concluez", "Échangez avec le client, acceptez la demande et suivez le projet jusqu'à la prestation et l'avis du client."],
      ]

  return (
    <section id="kh-steps" className="kh-section" aria-labelledby="kh-steps-title">
      <div className="kh-container">
        <Reveal className="kh-head">
          <p className="kh-eyebrow">{en ? "How it works" : "Comment ça marche"}</p>
          <h2 id="kh-steps-title" className="kh-title">{en ? <>From the profile to the <em>booking</em>, in three steps.</> : <>De la fiche à la <em>réservation</em>, en trois étapes.</>}</h2>
        </Reveal>
        <ol className="kh-steps-list">
          {steps.map(([Icon, title, text], index) => (
            <Reveal as="li" key={title} className="kh-step" delay={index * 0.1}>
              <p className="kh-step-num">0{index + 1}</p>
              <span className="kh-step-icon"><Icon size={20} aria-hidden="true" /></span>
              <h3>{title}</h3>
              <p>{text}</p>
            </Reveal>
          ))}
        </ol>
      </div>
    </section>
  )
}
