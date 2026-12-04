import { ChevronDown } from "lucide-react"
import { useI18n } from "@/i18n/kora-i18n.jsx"
import { Reveal, SectionHeader } from "./landingKit.jsx"

// Questions que se pose un manager avant de s'inscrire. Les réponses suivent
// les règles réelles (CGV, page Abonnement) : à mettre à jour avec elles.
export default function LandingManagerFaq() {
  const { language } = useI18n()
  const en = language === "en"
  const items = en
    ? [
        ["Do I need to pay to try KORA?", "No. The 30-day trial starts when you sign up as a manager, with no payment. You can already publish a talent and receive requests."],
        ["Does KORA take a commission on my bookings?", "No, 0%. You set and collect your fees directly with your clients. KORA only charges the monthly subscription."],
        ["What happens when my subscription ends?", "Your account becomes read-only and your talents leave the public search. Your data is kept until you renew."],
        ["How do I pay for the subscription?", "On SasPay's secure payment page. Your subscription activates automatically for 30 days, with no automatic renewal."],
      ]
    : [
        ["Faut-il payer pour essayer KORA ?", "Non. L'essai de 30 jours démarre à votre inscription en tant que manager, sans paiement. Vous pouvez déjà publier un talent et recevoir des demandes."],
        ["KORA prend-il une commission sur mes prestations ?", "Non, 0 %. Vous fixez et encaissez vos cachets directement avec vos clients. KORA facture uniquement l'abonnement mensuel."],
        ["Que se passe-t-il à la fin de mon abonnement ?", "Votre compte passe en lecture seule et vos talents sortent de la recherche publique. Vos données sont conservées jusqu'au renouvellement."],
        ["Comment payer l'abonnement ?", "Sur la page de paiement sécurisée de SasPay. L'abonnement s'active automatiquement pour 30 jours, sans renouvellement automatique."],
      ]

  return (
    <section id="faq-managers" className="kora-lp-section" aria-labelledby="manager-faq-title">
      <div className="kora-lp-container">
        <SectionHeader
          titleId="manager-faq-title"
          eyebrow={en ? "FAQ" : "FAQ"}
          title={en ? "Questions from managers" : "Les questions des managers"}
        />
        <Reveal>
          <div className="mx-auto mt-8 max-w-3xl divide-y divide-border/70 rounded-3xl border border-border/70 bg-card">
            {items.map(([question, answer], index) => (
              <details key={question} className="group px-6 py-5" open={index === 0}>
                <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 text-base font-extrabold">
                  {question}
                  <ChevronDown className="h-5 w-5 shrink-0 transition-transform group-open:rotate-180" aria-hidden="true" />
                </summary>
                <p className="mt-3 text-[15px] leading-relaxed text-muted-foreground">{answer}</p>
              </details>
            ))}
          </div>
        </Reveal>
      </div>
    </section>
  )
}
