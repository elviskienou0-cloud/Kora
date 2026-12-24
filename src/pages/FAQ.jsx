import { useState } from "react"
import { Link } from "react-router-dom"
import { ChevronDown } from "lucide-react"
import LandingFooter from "@/components/landing/LandingFooter.jsx"
import LandingHeader from "@/components/landing/LandingHeader.jsx"
import { useI18n } from "@/i18n/kora-i18n.jsx"

export const FAQS = [
  {
    question: "Qu'est-ce que KORA ?",
    answer:
      "KORA est une plateforme qui permet de découvrir des talents, de consulter leurs profils et de faciliter les échanges autour de projets.",
    questionEn: "What is KORA?",
    answerEn: "KORA is a platform to discover talents, view their profiles and organise work with them.",
  },
  {
    question: "Quels types de talents peuvent être présents sur KORA ?",
    answer:
      "KORA peut accueillir différents profils : artistes, créateurs de contenu, influenceurs, sportifs, photographes, vidéastes, humoristes, mannequins, consultants et autres professionnels créatifs.",
    questionEn: "What kinds of talents are on KORA?",
    answerEn: "Artists, content creators, influencers, athletes, photographers, videographers, comedians, models, consultants and other creative professionals.",
  },
  {
    question: "Qui peut utiliser KORA ?",
    answer:
      "KORA est destiné notamment aux clients qui recherchent des talents et aux managers qui souhaitent présenter et gérer les profils des talents qu'ils accompagnent.",
    questionEn: "Who can use KORA?",
    answerEn: "Clients looking for talents, and managers who want to present and manage the talents they represent.",
  },
  {
    question: "Comment rechercher un talent ?",
    answer:
      "Depuis l'espace de recherche, vous pouvez parcourir les talents disponibles et utiliser les informations et catégories proposées pour trouver un profil correspondant à votre besoin.",
    questionEn: "How do I search for a talent?",
    answerEn: "Browse the available talents from the search area and use the categories to find a profile that matches your need.",
  },
  {
    question: "Pourquoi un talent que je viens de créer n'apparaît-il pas dans ma recherche ?",
    answer:
      "Un talent créé reste en attente tant que son manager ne l'a pas publié. Ouvrez « Mes talents » et touchez « Publier » : la fiche apparaît aussitôt dans la recherche, à condition que votre abonnement soit actif. Une fiche rejetée ou suspendue par KORA ne peut pas être republiée sans l'accord d'un administrateur.",
    questionEn: "Why doesn't a talent I just created appear in search?",
    answerEn: "A new talent stays pending until its manager publishes it. Open “My talents” and tap “Publish”: the profile appears in search right away, as long as your subscription is active. A profile rejected or suspended by KORA cannot be published again without an administrator's approval.",
  },
  {
    question: "Comment un manager peut-il gérer un talent ?",
    answer:
      "Un manager peut gérer les talents associés à son compte depuis son espace Manager, notamment consulter leurs informations et, selon les fonctionnalités disponibles, modifier leurs profils.",
    questionEn: "How does a manager manage a talent?",
    answerEn: "From the Manager area, managers view and edit the talents linked to their account.",
  },
  {
    question: "Un manager peut-il modifier un profil ?",
    answer:
      "Oui. Un manager peut modifier les informations des talents qu'il est autorisé à gérer. Les modifications restent soumises aux règles de sécurité et d'accès de KORA.",
    questionEn: "Can a manager edit a profile?",
    answerEn: "Yes. A manager can edit the talents they are allowed to manage, within KORA's security and access rules.",
  },
  {
    question: "Puis-je ajouter plusieurs talents ?",
    answer:
      "Oui, un manager peut ajouter plusieurs talents selon les limites prévues par son abonnement et les règles applicables à son compte.",
    questionEn: "Can I add several talents?",
    answerEn: "Yes, up to the limit of your subscription.",
  },
  {
    question: "Comment contacter un talent ?",
    answer:
      "Ouvrez sa fiche puis choisissez « Contacter » pour écrire à son manager, ou « Réserver » pour envoyer une demande avec la prestation, les dates, le lieu et le budget. Un compte client est nécessaire.",
    questionEn: "How do I contact a talent?",
    answerEn: "Open the profile, then choose “Contact” to write to the manager, or “Book” to send a request with the service, dates, location and budget. A client account is required.",
  },
  {
    question: "KORA est-il une agence artistique ?",
    answer:
      "Non. KORA est une plateforme de mise en relation et de gestion de profils. KORA n'est pas automatiquement le représentant, l'agent ou le manager des talents présents sur la plateforme.",
    questionEn: "Is KORA a talent agency?",
    answerEn: "No. KORA connects people and manages profiles. It does not represent the talents listed on the platform.",
  },
  {
    question: "Les informations présentes sur les profils sont-elles vérifiées ?",
    answer:
      "Toutes les informations d'un profil ne doivent pas être considérées comme vérifiées automatiquement. Certaines informations peuvent être fournies directement par les utilisateurs. KORA peut mettre en place des processus de vérification pour certains profils ou certaines informations.",
    questionEn: "Is the information on profiles verified?",
    answerEn: "Not automatically. Some information is provided by users. KORA may verify certain profiles or details.",
  },
  {
    question: "Que signifie un profil vérifié ?",
    answer:
      "La vérification indique qu'un contrôle spécifique a été effectué conformément au processus de vérification utilisé par KORA. Elle ne signifie pas que toutes les informations ou toutes les prestations du talent sont garanties par KORA.",
    questionEn: "What does a verified profile mean?",
    answerEn: "It means KORA carried out a specific check. It does not guarantee all the information or every service of the talent.",
  },
  {
    question: "Pourquoi certains talents ne sont-ils pas visibles publiquement ?",
    answer:
      "Un profil n'est pas visible quand son manager ne l'a pas encore publié ou l'a masqué, quand l'abonnement du manager a expiré, ou quand KORA l'a suspendu ou rejeté.",
    questionEn: "Why are some talents not publicly visible?",
    answerEn: "A profile is hidden when its manager has not published it or has hidden it, when the manager's subscription has expired, or when KORA has suspended or rejected it.",
  },
  {
    question: "KORA propose-t-il des abonnements pour les managers ?",
    answer:
      "Oui. Après l'essai gratuit de 30 jours, les managers choisissent la formule Pro ou Business. Les prix et les fonctionnalités de chaque formule sont affichés dans l'espace Abonnement. KORA est gratuit pour les clients.",
    questionEn: "Does KORA offer subscriptions for managers?",
    answerEn: "Yes. After the 30-day free trial, managers choose the Pro or Business plan. Prices and features are shown in the Subscription area. KORA is free for clients.",
  },
  {
    question: "Comment fonctionne la période d'essai ?",
    answer:
      "Elle démarre à l'inscription d'un manager et dure 30 jours, sans paiement. À la fin, le compte passe en lecture seule et ses talents quittent la recherche publique jusqu'au choix d'une formule. Les données sont conservées.",
    questionEn: "How does the trial period work?",
    answerEn: "It starts when a manager signs up and lasts 30 days, with no payment. Afterwards the account becomes read-only and its talents leave the public search until a plan is chosen. Data is kept.",
  },
  {
    question: "Comment fonctionne le paiement d'un abonnement ?",
    answer:
      "Choisissez Pro ou Business dans l'espace Abonnement, puis payez sur la page sécurisée de SasPay. L'abonnement s'active automatiquement dès que SasPay confirme le paiement, pour 30 jours, sans renouvellement automatique.",
    questionEn: "How do I pay for a subscription?",
    answerEn: "Choose Pro or Business in the Subscription area, then pay on SasPay's secure page. The subscription activates as soon as SasPay confirms the payment, for 30 days, with no automatic renewal.",
  },
  {
    question: "Que faire si mon paiement n'est pas encore validé ?",
    answer:
      "Si SasPay n'a pas confirmé votre paiement après 30 minutes, envoyez une preuve de paiement depuis l'historique de votre page Abonnement. Un administrateur KORA la vérifie puis active votre abonnement. Contactez KORA si le délai se prolonge.",
    questionEn: "What if my payment is not confirmed yet?",
    answerEn: "If SasPay has not confirmed your payment after 30 minutes, send a proof of payment from the history on your Subscription page. A KORA administrator checks it and activates your subscription. Contact KORA if it takes longer.",
  },
  {
    question: "Que faire si je rencontre un bug ?",
    answer:
      "Vous pouvez utiliser la page « Signaler un problème » afin de transmettre une description du bug, la page concernée, les étapes permettant de reproduire le problème et, si possible, une capture d'écran.",
    questionEn: "What if I find a bug?",
    answerEn: "Use the “Report a problem” page: describe the bug, the page concerned, the steps to reproduce it and, if possible, add a screenshot.",
  },
  {
    question: "Comment signaler un profil ou un contenu problématique ?",
    answer:
      "Touchez « Signaler » sur la fiche concernée et décrivez le problème. L'équipe KORA examine chaque signalement. Vous pouvez aussi écrire à KORA depuis la page Contact.",
    questionEn: "How do I report a profile or content?",
    answerEn: "Tap “Report” on the profile concerned and describe the problem. The KORA team reviews every report. You can also write to KORA from the Contact page.",
  },
  {
    question: "Comment protéger mon compte KORA ?",
    answer:
      "Utilisez un mot de passe suffisamment robuste, ne partagez jamais vos identifiants et évitez de vous connecter depuis un appareil auquel d'autres personnes ont accès. Contactez KORA si vous constatez une activité inhabituelle sur votre compte.",
    questionEn: "How do I protect my KORA account?",
    answerEn: "Use a strong password, never share your login details and avoid signing in on a device other people use. Contact KORA if you notice unusual activity.",
  },
  {
    question: "Puis-je supprimer mon compte ?",
    answer:
      "Oui. Connectez-vous, ouvrez vos paramètres puis « Gérer mes données personnelles » : vous pouvez y télécharger vos données et supprimer votre compte. Certaines informations peuvent être conservées lorsque la loi l'exige.",
    questionEn: "Can I delete my account?",
    answerEn: "Yes. Sign in, open your settings, then “Manage my personal data”: you can download your data and delete your account there. Some information may be kept when the law requires it.",
  },
  {
    question: "Comment contacter KORA ?",
    answer:
      "Vous pouvez utiliser la page Contact pour envoyer votre demande à l'équipe KORA. Pour un problème technique, vous pouvez également utiliser la page « Signaler un problème ».",
    questionEn: "How do I contact KORA?",
    answerEn: "Use the Contact page to write to the KORA team. For a technical problem, you can also use the “Report a problem” page.",
  },
]

export default function FAQ() {
  const { language } = useI18n()
  const en = language === "en"
  const [openIndex, setOpenIndex] = useState(null)

  const toggleQuestion = (index) => {
    setOpenIndex((currentIndex) =>
      currentIndex === index ? null : index
    )
  }

  return (
    <div className="min-h-screen bg-background text-foreground kora-public-shell">

      {/* =========================
          HEADER
      ========================== */}

      <LandingHeader />

      {/* =========================
          CONTENT
      ========================== */}

      <main className="kora-content-page kora-faq-page">

        <div className="mb-12 kora-page-intro">
          <p className="text-sm font-medium text-gold mb-3">
            Centre d'aide
          </p>

          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-foreground">
            Questions fréquentes
          </h1>

          <p className="mt-4 text-muted-foreground max-w-2xl leading-relaxed">
            Retrouvez les réponses aux principales questions concernant
            KORA, les talents, les managers et l'utilisation de la plateforme.
          </p>
        </div>

        {/* =========================
            FAQ ACCORDION
        ========================== */}

        <div className="space-y-3">
          {FAQS.map((item, index) => {
            const isOpen = openIndex === index

            return (
              <div
                key={item.question}
                className="border border-border rounded-2xl bg-card overflow-hidden kora-faq-item"
              >
                <button
                  type="button"
                  onClick={() => toggleQuestion(index)}
                  aria-expanded={isOpen}
                  aria-controls={`faq-answer-${index}`}
                  className="w-full flex items-center justify-between gap-4 p-5 text-left hover:bg-muted/40 transition-colors"
                >
                  <span className="font-medium text-foreground">
                    {en ? item.questionEn : item.question}
                  </span>

                  <ChevronDown
                    className={`h-5 w-5 shrink-0 text-muted-foreground transition-transform duration-200 ${
                      isOpen ? "rotate-180" : ""
                    }`}
                  />
                </button>

                {isOpen && (
                  <div
                    id={`faq-answer-${index}`}
                    className="px-5 pb-5"
                  >
                    <div className="border-t border-border pt-4 text-sm leading-7 text-muted-foreground">
                      {en ? item.answerEn : item.answer}
                    </div>
                  </div>
                )}
              </div>
            )
          })}
        </div>

        {/* =========================
            CONTACT CTA
        ========================== */}

        <div className="mt-12 rounded-2xl border border-border bg-card p-6 sm:p-8 text-center">

          <h2 className="text-xl font-semibold text-foreground">
            Vous ne trouvez pas votre réponse ?
          </h2>

          <p className="mt-2 text-sm text-muted-foreground">
            Notre équipe peut vous aider pour une question ou un problème
            concernant KORA.
          </p>

          <div className="mt-6 flex flex-col sm:flex-row justify-center gap-3">

            <Link
              to="/contact"
              className="inline-flex items-center justify-center rounded-xl px-5 py-3 bg-foreground text-background text-sm font-medium hover:opacity-90 transition-opacity"
            >
              Contacter KORA
            </Link>

            <Link
              to="/signaler-un-probleme"
              className="inline-flex items-center justify-center rounded-xl px-5 py-3 border border-border text-foreground text-sm font-medium hover:bg-muted transition-colors"
            >
              Signaler un problème
            </Link>

          </div>
        </div>

      </main>

      <LandingFooter />
    </div>
  )
}
