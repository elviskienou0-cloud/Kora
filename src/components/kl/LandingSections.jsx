import { Link, useNavigate } from "react-router-dom"
import { toast } from "sonner"
import koraLogo from "@/assets/kora-logo.svg"
import { useAuth } from "@/lib/AuthContext"
import { useI18n } from "@/i18n/kora-i18n.jsx"

const REGISTER_MANAGER = "/register?role=manager"
const REGISTER_CLIENT = "/register?role=client"

export function useLandingLang() {
  const { language, setLanguage } = useI18n()
  const en = language === "en"
  return { en, L: (fr, english) => (en ? english : fr), toggle: () => setLanguage(en ? "fr" : "en") }
}

// Durée d'essai lue dans la formule FREE ; null tant qu'elle n'est pas chargée.
function trialLabel(trialDays, en) {
  if (!trialDays) return en ? "Free trial" : "Essai gratuit"
  return en ? `${trialDays}-day free trial` : `${trialDays} jours d'essai gratuit`
}

export function LandingHeader() {
  const { en, L, toggle } = useLandingLang()
  return (
    <header className="kl-header">
      <div className="kl-wrap">
        <Link to="/" className="kl-brand" aria-label={L("KORA, accueil", "KORA, home")}>
          <img src={koraLogo} alt="" width="30" height="30" />KORA
        </Link>
        <nav className="kl-nav" aria-label={L("Sections de la page", "Page sections")}>
          <a href="#fonctions">{L("Fonctions", "Features")}</a>
          <a href="#tarifs">{L("Tarifs", "Pricing")}</a>
          <a href="#questions">{L("Questions", "Questions")}</a>
        </nav>
        <div className="kl-header-end">
          <button type="button" className="kl-lang" onClick={toggle} aria-label={L("Switch to English", "Passer en français")} lang={en ? "fr" : "en"}>
            {en ? "FR" : "EN"}
          </button>
          <Link to="/login" className="kl-btn kl-btn-line kl-btn-sm kl-login">{L("Se connecter", "Log in")}</Link>
          <Link to={REGISTER_MANAGER} className="kl-btn kl-btn-gold kl-btn-sm">{L("Essai gratuit", "Free trial")}</Link>
        </div>
      </div>
    </header>
  )
}

export function LandingHero({ trialDays, ctaRef }) {
  const { en, L } = useLandingLang()
  return (
    <section className="kl-hero" aria-labelledby="kl-hero-title">
      <div className="kl-wrap kl-hero-grid">
        <div>
          <p className="kl-kicker">{L("Pour les managers de talents", "For talent managers")}</p>
          <h1 id="kl-hero-title">
            {L("Vos talents. Leurs réservations.", "Your talents. Their bookings.")} <span>{L("Une seule app.", "One app.")}</span>
          </h1>
          <p className="kl-hero-lead">
            {L(
              "Créez la fiche de chaque artiste, recevez les demandes des organisateurs avec dates, lieu et budget, et répondez depuis votre téléphone.",
              "Build a profile for each artist, receive organisers' requests with dates, location and budget, and reply from your phone.",
            )}
          </p>
          <div className="kl-hero-cta" ref={ctaRef}>
            <Link to={REGISTER_MANAGER} className="kl-btn kl-btn-gold">{L("Démarrer l'essai gratuit", "Start the free trial")}</Link>
            <Link to={REGISTER_CLIENT} className="kl-link kl-muted">{L("Je cherche un talent →", "I'm looking for a talent →")}</Link>
          </div>
          <ul className="kl-hero-facts">
            <li>{trialLabel(trialDays, en)}, {L("sans payer", "no payment")}</li>
            <li>{L("0 % de commission", "0% commission")}</li>
            <li>{L("Abonnement payé par Mobile Money", "Subscription paid with Mobile Money")}</li>
          </ul>
        </div>
        <PhoneMock />
      </div>
    </section>
  )
}

// Illustration dessinée en code, annoncée comme maquette : aucune donnée réelle.
function PhoneMock() {
  const { L } = useLandingLang()
  return (
    <figure className="kl-mock" style={{ margin: 0 }}>
      <div className="kl-phone" aria-hidden="true">
        <div className="kl-screen">
          <div className="kl-screen-top"><span>9:41</span><span>KORA</span></div>
          <h3>{L("Demandes", "Requests")}</h3>
          <p className="kl-screen-sub">{L("1 nouvelle aujourd'hui", "1 new today")}</p>
          <div className="kl-req">
            <div className="kl-req-head"><span>{L("Pour : votre talent", "For: your talent")}</span><span className="kl-req-tag">{L("Nouvelle", "New")}</span></div>
            <p className="kl-req-title">{L("Concert de mariage", "Wedding concert")}</p>
            <dl className="kl-req-rows" style={{ margin: 0 }}>
              <div><dt>{L("Date", "Date")}</dt><dd>{L("Samedi, 20 h", "Saturday, 8 pm")}</dd></div>
              <div><dt>{L("Lieu", "Location")}</dt><dd>Ouagadougou</dd></div>
              <div><dt>{L("Budget", "Budget")}</dt><dd>{L("Indiqué par le client", "Set by the client")}</dd></div>
            </dl>
            <div className="kl-req-actions"><span>{L("Accepter", "Accept")}</span><span>{L("Répondre", "Reply")}</span></div>
          </div>
          <div className="kl-req-mini"><i /><div><span className="kl-bar" /><span className="kl-bar" /></div></div>
          <div className="kl-req-mini"><i /><div><span className="kl-bar" /><span className="kl-bar" /></div></div>
        </div>
      </div>
      <figcaption className="kl-mock-label">{L("Maquette d'illustration, données d'exemple", "Illustrative mock-up, sample data")}</figcaption>
    </figure>
  )
}

export function LandingFeatures() {
  const { L } = useLandingLang()
  const items = [
    [L("Une fiche pro pour chaque talent", "A professional profile for each talent"), L("Photos, portfolio, catégorie et ville sur une page. Vous envoyez un lien à l'organisateur au lieu d'une série de captures.", "Photos, portfolio, category and city on one page. Send the organiser a link instead of a pile of screenshots.")],
    [L("Des demandes complètes", "Complete requests"), L("Le client indique la prestation, les dates, le lieu et son budget avant de vous écrire. Vous savez tout de suite si ça vaut le déplacement.", "The client gives the service, dates, location and budget before writing to you. You know right away if it's worth it.")],
    [L("La discussion au même endroit", "The conversation in one place"), L("Une messagerie par demande, avec accusés de lecture. Plus besoin de retrouver qui a dit quoi dans vos appels.", "One chat per request, with read receipts. No more digging through calls to find who said what.")],
    [L("Votre cachet, affiché ou sur demande", "Your fee, shown or on request"), L("Vous choisissez de montrer votre tarif sur la fiche ou de le garder pour la discussion.", "Choose whether to show your rate on the profile or keep it for the conversation.")],
    [L("Prévenu dès qu'une demande arrive", "Notified as soon as a request arrives"), L("Une notification vous signale chaque nouvelle demande et chaque nouveau message.", "A notification flags every new request and every new message.")],
  ]
  return (
    <section id="fonctions" className="kl-section kl-light" aria-labelledby="kl-features-title">
      <div className="kl-wrap">
        <div className="kl-head kl-reveal">
          <p className="kl-kicker">{L("Ce que KORA fait pour vous", "What KORA does for you")}</p>
          <h2 id="kl-features-title">{L("Moins de messages perdus, plus de dates calées.", "Fewer lost messages, more confirmed dates.")}</h2>
        </div>
        <ol className="kl-list">
          {items.map(([title, text], index) => (
            <li key={title} className="kl-reveal">
              <span className="kl-list-num">{String(index + 1).padStart(2, "0")}</span>
              <h3>{title}</h3>
              <p className="kl-muted">{text}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}

export function LandingCommission({ trialDays }) {
  const { en, L } = useLandingLang()
  const steps = [
    [L("Créez votre compte manager", "Create your manager account"), en ? `Email and password. ${trialDays ? `The ${trialDays}-day trial` : "The free trial"} starts right away, with no payment.` : `Email et mot de passe. ${trialDays ? `L'essai de ${trialDays} jours` : "L'essai gratuit"} démarre tout de suite, sans payer.`],
    [L("Publiez votre premier talent", "Publish your first talent"), L("Ajoutez ses photos et son portfolio, puis partagez sa fiche avec vos contacts.", "Add photos and a portfolio, then share the profile with your contacts.")],
    [L("Répondez aux demandes", "Answer requests"), L("Acceptez, discutez avec le client et suivez la prestation jusqu'à son avis.", "Accept, talk with the client and follow the booking until their review.")],
  ]
  return (
    <section className="kl-section" aria-labelledby="kl-commission-title">
      <div className="kl-wrap">
        <div className="kl-figure kl-reveal">
          <p className="kl-figure-big" aria-hidden="true">0<small> %</small></p>
          <div>
            <h2 id="kl-commission-title">{L("de commission sur vos cachets.", "commission on your fees.")}</h2>
            <p className="kl-muted">{L("Vous fixez votre prix et le client vous paie directement. KORA facture seulement l'abonnement du manager.", "You set your price and the client pays you directly. KORA only charges the manager's subscription.")}</p>
          </div>
        </div>
        <div className="kl-head kl-reveal" style={{ marginTop: "clamp(72px, 11vw, 128px)" }}>
          <p className="kl-kicker">{L("Pour démarrer", "Getting started")}</p>
          <h2>{L("Trois étapes, depuis votre téléphone.", "Three steps, from your phone.")}</h2>
        </div>
        <ol className="kl-steps">
          {steps.map(([title, text]) => (
            <li key={title} className="kl-reveal">
              <h3>{title}</h3>
              <p className="kl-muted">{text}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}

const PLAN_ORDER = ["FREE", "PRO", "BUSINESS"]

export function LandingPricing({ plans, loading }) {
  const { en, L } = useLandingLang()
  const navigate = useNavigate()
  const { user } = useAuth()
  const money = (value) => new Intl.NumberFormat(en ? "en-GB" : "fr-FR", { maximumFractionDigits: 0 }).format(Number(value || 0))

  const choose = (id) => {
    if (id === "FREE") return navigate(REGISTER_MANAGER)
    if (user?.role === "manager") return navigate(`/manager/subscription?checkout=${id}`)
    if (user) return toast.error(L("Ces formules sont réservées aux comptes manager.", "These plans are for manager accounts."))
    try { sessionStorage.setItem("kora_pending_subscription_plan", id) } catch { /* le plan passe aussi dans l'URL */ }
    navigate(`${REGISTER_MANAGER}&plan=${id}`)
  }
  const limit = (plan) => {
    if (plan.talent_limit === null || plan.talent_limit === undefined) return L("Talents illimités", "Unlimited talents")
    const n = Number(plan.talent_limit)
    return `${n} talent${n > 1 ? "s" : ""}`
  }

  return (
    <section id="tarifs" className="kl-section kl-light" aria-labelledby="kl-pricing-title">
      <div className="kl-wrap">
        <div className="kl-head kl-reveal">
          <p className="kl-kicker">{L("Tarifs", "Pricing")}</p>
          <h2 id="kl-pricing-title">{L("Commencez gratuitement. Payez quand vous grandissez.", "Start free. Pay when you grow.")}</h2>
          <p className="kl-muted">{L("Abonnement de 30 jours, sans renouvellement automatique.", "30-day subscription, no automatic renewal.")}</p>
        </div>
        <div className="kl-plans" aria-busy={loading}>
          {loading
            ? PLAN_ORDER.map((id) => <div key={id} className="kl-plan kl-plan-skeleton" aria-hidden="true" />)
            : plans.length === 0
              ? <p className="kl-muted">{L("Les formules ne sont pas disponibles pour le moment. Réessayez dans quelques minutes.", "Plans are unavailable right now. Try again in a few minutes.")}</p>
              : plans.map((plan) => {
                const id = String(plan.id).toUpperCase()
                const main = id === "PRO"
                const free = id === "FREE"
                const price = Number(plan.price || 0)
                const features = Array.isArray(plan.features) ? plan.features.filter((item) => typeof item === "string" && item.trim()) : []
                const trial = Number(plan.trial_days) || 0
                return (
                  <article key={id} className={`kl-plan kl-reveal ${main ? "is-main" : ""}`} aria-labelledby={`kl-plan-${id}`}>
                    <p className="kl-plan-name" id={`kl-plan-${id}`}>
                      {free ? L("Essai gratuit", "Free trial") : plan.name}
                      {main ? <span className="kl-plan-badge">{L("Recommandé", "Recommended")}</span> : null}
                    </p>
                    <p className="kl-plan-price">
                      {money(price)} <span className="kl-muted">FCFA {free ? (trial ? (en ? `for ${trial} days` : `pendant ${trial} jours`) : "") : L("/ 30 jours", "/ 30 days")}</span>
                    </p>
                    <p className="kl-muted">{limit(plan)}</p>
                    <ul data-i18n-ignore>{features.map((feature) => <li key={feature}>{feature}</li>)}</ul>
                    <button
                      type="button"
                      className={`kl-btn kl-btn-block ${free ? "kl-btn-gold" : main ? "kl-btn-line" : "kl-btn-dark"}`}
                      onClick={() => choose(id)}
                    >
                      {free ? L("Démarrer l'essai", "Start the trial") : L(`Choisir ${plan.name}`, `Choose ${plan.name}`)}
                    </button>
                  </article>
                )
              })}
        </div>
        <p className="kl-plans-note kl-muted">
          {L("Les formules payantes s'activent automatiquement dès que SasPay confirme le paiement Mobile Money.", "Paid plans activate automatically once SasPay confirms the Mobile Money payment.")}
          {" "}
          <span className="kl-todo">{L("[À CONFIRMER : opérateurs acceptés par SasPay]", "[TO CONFIRM: operators accepted by SasPay]")}</span>
        </p>
      </div>
    </section>
  )
}

export function LandingFaq({ trialDays }) {
  const { en, L } = useLandingLang()
  const trial = trialDays ? (en ? `The ${trialDays}-day trial` : `L'essai de ${trialDays} jours`) : L("L'essai gratuit", "The free trial")
  const items = [
    [L("Faut-il payer pour essayer KORA ?", "Do I need to pay to try KORA?"), en ? `No. ${trial} starts when you sign up as a manager, with no payment. You can publish a talent and receive requests right away.` : `Non. ${trial} démarre à votre inscription en tant que manager, sans paiement. Vous pouvez publier un talent et recevoir des demandes tout de suite.`],
    [L("KORA prend-il une commission sur mes prestations ?", "Does KORA take a commission on my bookings?"), L("Non, 0 %. Vous fixez et encaissez vos cachets directement avec vos clients. KORA facture uniquement l'abonnement mensuel.", "No, 0%. You set and collect your fees directly with your clients. KORA only charges the monthly subscription.")],
    [L("Que se passe-t-il à la fin de mon abonnement ?", "What happens when my subscription ends?"), L("Votre compte passe en lecture seule et vos talents sortent de la recherche. Vos données sont conservées jusqu'au renouvellement.", "Your account becomes read-only and your talents leave the search. Your data is kept until you renew.")],
    [L("Comment payer l'abonnement ?", "How do I pay for the subscription?"), L("Sur la page de paiement sécurisée de SasPay. L'abonnement s'active automatiquement pour 30 jours, sans renouvellement automatique.", "On SasPay's secure payment page. The subscription activates automatically for 30 days, with no automatic renewal.")],
    [L("Je suis organisateur, KORA est-il pour moi ?", "I'm an organiser. Is KORA for me?"), L("Oui. Créez un compte client gratuit, parcourez les talents et envoyez votre demande au manager.", "Yes. Create a free client account, browse talents and send your request to the manager.")],
  ]
  return (
    <section id="questions" className="kl-section" aria-labelledby="kl-faq-title">
      <div className="kl-wrap kl-faq-grid">
        <div className="kl-head kl-reveal">
          <p className="kl-kicker">{L("Questions", "Questions")}</p>
          <h2 id="kl-faq-title">{L("Ce que les managers nous demandent.", "What managers ask us.")}</h2>
        </div>
        <div className="kl-faq kl-reveal">
          {items.map(([question, answer]) => (
            <details key={question}>
              <summary>{question}</summary>
              <p className="kl-muted">{answer}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  )
}

export function LandingFinal({ trialDays, finalRef }) {
  const { en, L } = useLandingLang()
  return (
    <section className="kl-final" aria-labelledby="kl-final-title">
      <div className="kl-wrap kl-reveal" ref={finalRef}>
        <h2 id="kl-final-title">{L("Votre premier talent en ligne aujourd'hui.", "Your first talent online today.")}</h2>
        <p className="kl-muted">{trialLabel(trialDays, en)}. {L("Aucun paiement pour commencer, 0 % de commission ensuite.", "No payment to start, 0% commission after.")}</p>
        <Link to={REGISTER_MANAGER} className="kl-btn kl-btn-gold">{L("Créer mon compte manager", "Create my manager account")}</Link>
        <p className="kl-client">
          <span className="kl-muted">{L("Vous organisez un événement ?", "Organising an event?")}</span>
          <Link to={REGISTER_CLIENT} className="kl-link">{L("Créer un compte client →", "Create a client account →")}</Link>
        </p>
      </div>
    </section>
  )
}

export function LandingFooter() {
  const { L } = useLandingLang()
  const groups = [
    [L("Aide", "Help"), [[L("Contact", "Contact"), "/contact"], ["FAQ", "/faq"], [L("Signaler un problème", "Report an issue"), "/signaler-un-probleme"]]],
    [L("Légal", "Legal"), [[L("Conditions d'utilisation", "Terms of use"), "/conditions"], [L("Confidentialité", "Privacy"), "/confidentialite"], [L("Cookies", "Cookies"), "/cookies"], [L("Mentions légales", "Legal notice"), "/mentions-legales"], ["CGV", "/cgv"]]],
    [L("Compte", "Account"), [[L("Se connecter", "Log in"), "/login"], [L("Essai manager", "Manager trial"), REGISTER_MANAGER], [L("Compte client", "Client account"), REGISTER_CLIENT]]],
  ]
  return (
    <footer className="kl-footer">
      <div className="kl-wrap">
        <div className="kl-footer-grid">
          <div>
            <Link to="/" className="kl-brand"><img src={koraLogo} alt="" width="30" height="30" />KORA</Link>
            <ul style={{ marginTop: 12 }}>
              <li><a href="mailto:kora.contact1@gmail.com">kora.contact1@gmail.com</a></li>
              <li><a href="tel:+22670271810">+226 70 27 18 10</a></li>
            </ul>
          </div>
          {groups.map(([title, links]) => (
            <nav key={title} aria-label={title}>
              <h3>{title}</h3>
              <ul>{links.map(([label, href]) => <li key={href}><Link to={href}>{label}</Link></li>)}</ul>
            </nav>
          ))}
        </div>
        <p className="kl-footer-legal">© {new Date().getFullYear()} KORA · Ouagadougou, Burkina Faso</p>
      </div>
    </footer>
  )
}

export function LandingSticky({ visible }) {
  const { L } = useLandingLang()
  return (
    <div className={`kl-sticky ${visible ? "is-on" : ""}`} aria-hidden={!visible}>
      <Link to={REGISTER_MANAGER} className="kl-btn kl-btn-gold" tabIndex={visible ? 0 : -1}>{L("Démarrer l'essai gratuit", "Start the free trial")}</Link>
    </div>
  )
}

export { PLAN_ORDER }
