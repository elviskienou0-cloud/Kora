import { Link } from "react-router-dom"
import { ArrowRight, Plus } from "lucide-react"
import { useI18n } from "@/i18n/kora-i18n.jsx"
import Reveal from "./Reveal.jsx"

// Réponses alignées sur les CGV et la page Abonnement : à tenir à jour avec elles.
export default function HomeFaq() {
  const { language } = useI18n()
  const en = language === "en"
  const items = en
    ? [
        ["Do I need to pay to try KORA?", "No. The 30-day trial starts when you sign up as a manager, with no payment. You can publish a talent and receive requests right away."],
        ["Does KORA take a commission on my bookings?", "No, 0%. You set and collect your fees directly with your clients. KORA only charges the monthly subscription."],
        ["What happens when my subscription ends?", "Your account becomes read-only and your talents leave the public search. Your data is kept until you renew."],
        ["How do I pay for the subscription?", "On SasPay's secure payment page. The subscription activates automatically for 30 days, with no automatic renewal."],
        ["I'm a client. Is KORA for me?", "Yes. Browse published profiles, contact the manager and send a booking request, free of charge."],
      ]
    : [
        ["Faut-il payer pour essayer KORA ?", "Non. L'essai de 30 jours démarre à votre inscription en tant que manager, sans paiement. Vous pouvez publier un talent et recevoir des demandes tout de suite."],
        ["KORA prend-il une commission sur mes prestations ?", "Non, 0 %. Vous fixez et encaissez vos cachets directement avec vos clients. KORA facture uniquement l'abonnement mensuel."],
        ["Que se passe-t-il à la fin de mon abonnement ?", "Votre compte passe en lecture seule et vos talents sortent de la recherche publique. Vos données sont conservées jusqu'au renouvellement."],
        ["Comment payer l'abonnement ?", "Sur la page de paiement sécurisée de SasPay. L'abonnement s'active automatiquement pour 30 jours, sans renouvellement automatique."],
        ["Je suis client, KORA est-il pour moi ?", "Oui. Parcourez les profils publiés, contactez le manager et envoyez une demande de réservation, gratuitement."],
      ]

  return (
    <section id="faq-managers" className="kh-section kh-faq kh-light" aria-labelledby="kh-faq-title">
      <div className="kh-container kh-faq-grid">
        <Reveal className="kh-faq-aside">
          <p className="kh-eyebrow">FAQ</p>
          <h2 id="kh-faq-title" className="kh-title">{en ? <>Your questions, <em className="kh-accent">straight</em> answers.</> : <>Vos questions, des réponses <em className="kh-accent">franches</em>.</>}</h2>
          <div className="kh-faq-contact">
            <p><strong>{en ? "Another question?" : "Une autre question ?"}</strong> {en ? "The KORA team answers by email or phone." : "L'équipe KORA répond par email ou par téléphone."}</p>
            <Link to="/contact" className="kh-link">{en ? "Contact us" : "Nous écrire"} <ArrowRight size={16} aria-hidden="true" /></Link>
          </div>
        </Reveal>
        <div className="kh-faq-list">
          {items.map(([question, answer], index) => (
            <Reveal key={question} delay={index * 0.06}>
              <details className="kh-faq-item" open={index === 0}>
                <summary>{question}<Plus size={20} aria-hidden="true" /></summary>
                <p>{answer}</p>
              </details>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  )
}
