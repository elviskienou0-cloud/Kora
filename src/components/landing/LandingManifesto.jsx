import { useI18n } from "@/i18n/kora-i18n.jsx"
import { Reveal } from "./landingKit.jsx"

export default function LandingManifesto() {
  const { language } = useI18n()
  const en = language === "en"
  // Parcours manager en 3 étapes (la page convertit d'abord les managers).
  const items = en
    ? [
        ["01 · CREATE", "Create your talents' profiles: photos, portfolio, category, city and fee, which you can hide. Each profile has a shareable link."],
        ["02 · RECEIVE", "Receive complete requests from clients: type of service, dates, location and budget, with a notification."],
        ["03 · FOLLOW", "Chat with the client, accept the request and follow the project until the service is delivered and reviewed."],
      ]
    : [
        ["01 · CRÉEZ", "Créez la fiche de vos talents : photos, portfolio, catégorie, ville et cachet, que vous pouvez masquer. Chaque fiche se partage par lien."],
        ["02 · RECEVEZ", "Recevez des demandes complètes des clients : type de prestation, dates, lieu et budget, avec une notification."],
        ["03 · SUIVEZ", "Échangez avec le client, acceptez la demande et suivez le projet jusqu'à la prestation et l'avis du client."],
      ]

  return (
    <section className="kora-lp-section kora-spotlight-manifesto kora-final-manifesto" aria-labelledby="manifesto-title">
      <div className="kora-lp-container">
        <Reveal>
          <p className="kora-final-manifesto-lead">{en ? "From the talent profile to the signed collaboration, in three steps." : "De la fiche talent à la collaboration signée, en trois étapes."}</p>
        </Reveal>
        <Reveal className="kora-steps-reveal">
          <div className="kora-final-manifesto-grid kora-steps-grid">
            {items.map(([title, text], index) => <article key={title} style={{ "--step-index": index }}><span>{title}</span><p>{text}</p></article>)}
          </div>
        </Reveal>
      </div>
    </section>
  )
}
