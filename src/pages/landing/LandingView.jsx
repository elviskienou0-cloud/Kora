import { Link } from "react-router-dom"
import { ArrowRight, Check, Mail, Phone } from "lucide-react"
import koraLogo from "@/assets/kora-logo.svg"

// Landing manager, rendue à l'identique par l'application et par le
// pré-rendu du build (scripts/prerender-landing.mjs). Aucun hook de contexte
// ici : la langue, les formules et le sélecteur de langue arrivent en props.

export const SIGNUP_PATH = "/register?role=manager"
const PLAN_ORDER = ["FREE", "PRO", "BUSINESS"]

function Cta({ en, className = "" }) {
  return (
    <Link to={SIGNUP_PATH} className={`kl-cta ${className}`}>
      {en ? "Create my manager space" : "Créer mon espace manager"}
      <ArrowRight size={18} aria-hidden="true" />
    </Link>
  )
}

function CtaNote({ en }) {
  return <p className="kl-cta-note">{en ? "30 days free, no payment · 0% commission" : "30 jours gratuits, sans paiement · 0 % de commission"}</p>
}

// Emplacement visible tant que la vraie capture n'est pas fournie.
function Shot({ label }) {
  return (
    <figure className="kl-shot">
      <span className="kl-shot-tag">[À FOURNIR]</span>
      <figcaption>{label}</figcaption>
    </figure>
  )
}

function formatPrice(value, en) {
  return new Intl.NumberFormat(en ? "en-GB" : "fr-FR", { maximumFractionDigits: 0 }).format(Number(value || 0))
}

function talentLimit(plan, en) {
  if (plan.talent_limit === null || plan.talent_limit === undefined) return en ? "Unlimited talents" : "Talents illimités"
  const n = Number(plan.talent_limit)
  return en ? `${n} talent${n > 1 ? "s" : ""}` : `${n} talent${n > 1 ? "s" : ""}`
}

export function sortPlans(rows) {
  return (rows || [])
    .filter((plan) => PLAN_ORDER.includes(String(plan.id).toUpperCase()))
    .sort((a, b) => PLAN_ORDER.indexOf(String(a.id).toUpperCase()) - PLAN_ORDER.indexOf(String(b.id).toUpperCase()))
}

export default function LandingView({ en, plans, languageControl = null }) {
  const compare = en
    ? [
        ["Photos and videos sent one by one to every client.", "One profile per talent: photos, portfolio, category, city. You send a single link."],
        ["Requests get lost between messages and calls.", "Each request arrives with the date, place and budget. You accept it or reply in the chat: text, photos, voice notes."],
        ["The same fee explained to every new contact.", "The fee is shown on the profile, or hidden if you prefer to discuss it first."],
      ]
    : [
        ["Photos et vidéos envoyées une par une, à chaque client.", "Une fiche par talent : photos, portfolio, catégorie, ville. Vous envoyez un seul lien."],
        ["Les demandes se perdent entre les messages et les appels.", "Chaque demande arrive avec la date, le lieu et le budget. Vous acceptez ou vous répondez dans la messagerie : texte, photos, vocaux."],
        ["Le même tarif expliqué à chaque nouveau contact.", "Le cachet est affiché sur la fiche, ou masqué si vous préférez en parler d'abord."],
      ]
  const steps = en
    ? [
        ["Create your manager space", "From your phone or a computer, in the browser."],
        ["Add a talent", "Photos, portfolio, category, city and fee."],
        ["Share the link", "On WhatsApp, Facebook or by SMS. Requests arrive in KORA."],
      ]
    : [
        ["Créez votre espace manager", "Depuis votre téléphone ou un ordinateur, dans le navigateur."],
        ["Ajoutez un talent", "Photos, portfolio, catégorie, ville et cachet."],
        ["Partagez son lien", "Sur WhatsApp, Facebook ou par SMS. Les demandes arrivent dans KORA."],
      ]
  const faq = en
    ? [
        ["Do I need to pay to try KORA?", "No. The 30-day trial starts when you sign up as a manager, with no payment. You can publish a talent and receive requests right away."],
        ["Does KORA take a commission on my bookings?", "No, 0%. You set and collect your fees directly with your clients. KORA only charges the monthly subscription."],
        ["Will KORA bring me clients?", "KORA doesn't promise clients. You share your talents' links with your own contacts; clients create a free account to send their request."],
        ["How do I pay for the subscription?", "On SasPay's secure payment page. The subscription activates automatically for 30 days, with no automatic renewal."],
        ["What happens when my subscription ends?", "Your account becomes read-only and your talents leave the public search. Your data is kept until you renew."],
      ]
    : [
        ["Faut-il payer pour essayer KORA ?", "Non. L'essai de 30 jours démarre à votre inscription en tant que manager, sans paiement. Vous pouvez publier un talent et recevoir des demandes tout de suite."],
        ["KORA prend-il une commission sur mes prestations ?", "Non, 0 %. Vous fixez et encaissez vos cachets directement avec vos clients. KORA facture uniquement l'abonnement mensuel."],
        ["KORA va-t-il m'amener des clients ?", "KORA ne promet pas de clients. Vous partagez le lien de vos talents avec vos propres contacts ; le client crée un compte gratuit pour envoyer sa demande."],
        ["Comment payer l'abonnement ?", "Sur la page de paiement sécurisée de SasPay. L'abonnement s'active automatiquement pour 30 jours, sans renouvellement automatique."],
        ["Que se passe-t-il à la fin de mon abonnement ?", "Votre compte passe en lecture seule et vos talents sortent de la recherche publique. Vos données sont conservées jusqu'au renouvellement."],
      ]
  const planNames = { FREE: en ? "Free" : "Gratuit", PRO: "Pro", BUSINESS: "Business" }
  const sorted = sortPlans(plans)

  return (
    <div className="kl-page">
      <header className="kl-header">
        <div className="kl-wrap kl-header-row">
          <Link to="/" className="kl-brand" aria-label="KORA">
            <img src={koraLogo} alt="" width="32" height="32" />
            <span>KORA</span>
          </Link>
          <nav className="kl-header-nav" aria-label={en ? "Main" : "Principal"}>
            {languageControl}
            <Link to="/login" className="kl-header-link">{en ? "Log in" : "Se connecter"}</Link>
            <Link to={SIGNUP_PATH} className="kl-header-cta">{en ? "Free trial" : "Essai gratuit"}</Link>
          </nav>
        </div>
      </header>

      <main id="contenu">
        <section className="kl-hero" aria-labelledby="kl-hero-title">
          <div className="kl-wrap kl-hero-grid">
            <div>
              <p className="kl-kicker">{en ? "For talent managers · Burkina Faso" : "Pour les managers de talents · Burkina Faso"}</p>
              <h1 id="kl-hero-title">{en ? "Your talents, their requests and their fees, in one place." : "Vos talents, leurs demandes et leurs cachets, au même endroit."}</h1>
              <p className="kl-lead">{en ? "A professional profile for each talent, one link to send to your clients, and their booking requests filed with the date, place and budget." : "Une fiche pro pour chaque talent, un lien à envoyer à vos clients, et leurs demandes de réservation rangées avec la date, le lieu et le budget."}</p>
              <Cta en={en} />
              <CtaNote en={en} />
            </div>
            <Shot label={en ? "Screenshot: a talent profile on a phone (photos, category, fee)" : "Capture : la fiche d'un talent sur téléphone (photos, catégorie, cachet)"} />
          </div>
        </section>

        <section className="kl-section kl-light" aria-labelledby="kl-whatsapp-title">
          <div className="kl-wrap">
            <h2 id="kl-whatsapp-title">{en ? "Keep WhatsApp. Put everything else in KORA." : "Gardez WhatsApp. Rangez tout le reste dans KORA."}</h2>
            <p className="kl-lead">{en ? "You keep talking to your clients where you already do. KORA gives you what a chat can't keep in order." : "Vous continuez à parler à vos clients là où vous le faites déjà. KORA garde en ordre ce qu'une discussion mélange."}</p>
            <div className="kl-compare" role="table" aria-label={en ? "Today compared with KORA" : "Aujourd'hui comparé à KORA"}>
              <div className="kl-compare-head" role="row">
                <span role="columnheader">{en ? "Today" : "Aujourd'hui"}</span>
                <span role="columnheader">{en ? "With KORA" : "Avec KORA"}</span>
              </div>
              {compare.map(([before, after]) => (
                <div className="kl-compare-row" role="row" key={before}>
                  <p role="cell" className="kl-before">{before}</p>
                  <p role="cell" className="kl-after"><Check size={18} aria-hidden="true" />{after}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="kl-section" aria-labelledby="kl-link-title">
          <div className="kl-wrap kl-split">
            <div>
              <h2 id="kl-link-title">{en ? "Your clients stay yours." : "Vos clients restent les vôtres."}</h2>
              <p className="kl-lead">{en ? "KORA doesn't promise you clients. You share your talent's link with the people who already contact you, and their requests reach you in order." : "KORA ne vous promet pas de clients. Vous partagez le lien de votre talent avec les personnes qui vous contactent déjà, et leurs demandes vous arrivent en ordre."}</p>
              <ul className="kl-points">
                <li><Check size={18} aria-hidden="true" />{en ? "You send the link on WhatsApp, Facebook or by SMS." : "Vous envoyez le lien sur WhatsApp, Facebook ou par SMS."}</li>
                <li><Check size={18} aria-hidden="true" />{en ? "The client creates a free account and sends the request." : "Le client crée un compte gratuit et envoie sa demande."}</li>
                <li><Check size={18} aria-hidden="true" />{en ? "You get a notification and answer from your space." : "Vous recevez une notification et répondez depuis votre espace."}</li>
              </ul>
            </div>
            <Shot label={en ? "Screenshot: a client's booking request (date, place, budget)" : "Capture : la demande de réservation d'un client (date, lieu, budget)"} />
          </div>
        </section>

        <section className="kl-section kl-light" aria-labelledby="kl-steps-title">
          <div className="kl-wrap">
            <h2 id="kl-steps-title">{en ? "Ready in three steps" : "Prêt en trois étapes"}</h2>
            <ol className="kl-steps">
              {steps.map(([title, text], index) => (
                <li key={title}>
                  <span className="kl-step-num" aria-hidden="true">{index + 1}</span>
                  <div>
                    <h3>{title}</h3>
                    <p>{text}</p>
                  </div>
                </li>
              ))}
            </ol>
            <p className="kl-categories">{en ? "19 categories, including music, comedy, modelling, voice-over, events and sport." : "19 catégories, dont musique, humour, mannequinat, doublage, événementiel et sport."}</p>
            <Cta en={en} />
            <CtaNote en={en} />
          </div>
        </section>

        <section id="tarifs" className="kl-section" aria-labelledby="kl-pricing-title">
          <div className="kl-wrap">
            <h2 id="kl-pricing-title">{en ? "What it costs" : "Ce que ça coûte"}</h2>
            <p className="kl-lead">{en ? "You start with the free trial. Pro or Business are chosen later, from your space, if you need them." : "Vous commencez par l'essai gratuit. Pro ou Business se choisissent plus tard, depuis votre espace, si vous en avez besoin."}</p>
            {sorted.length > 0 && (
              <ul className="kl-plans">
                {sorted.map((plan) => {
                  const id = String(plan.id).toUpperCase()
                  const features = Array.isArray(plan.features) ? plan.features.filter((item) => typeof item === "string" && item.trim()) : []
                  return (
                    <li className={`kl-plan${id === "PRO" ? " is-pro" : ""}`} key={plan.id}>
                      <h3>{planNames[id] || plan.name}</h3>
                      <p className="kl-price"><strong>{formatPrice(plan.price, en)}</strong> FCFA{Number(plan.price) > 0 ? (en ? " / 30 days" : " / 30 jours") : ""}</p>
                      <p className="kl-plan-limit">{talentLimit(plan, en)}{id === "FREE" && plan.trial_days ? (en ? ` · ${plan.trial_days}-day trial` : ` · essai de ${plan.trial_days} jours`) : ""}</p>
                      <ul>
                        {features.map((feature) => <li key={feature}>{feature}</li>)}
                      </ul>
                    </li>
                  )
                })}
              </ul>
            )}
            <ul className="kl-money">
              <li><Check size={18} aria-hidden="true" />{en ? "0% commission: your fees are paid outside KORA." : "0 % de commission : vos cachets se règlent hors de KORA."}</li>
              <li><Check size={18} aria-hidden="true" />{en ? "No automatic renewal." : "Pas de renouvellement automatique."}</li>
              <li><Check size={18} aria-hidden="true" />{en ? "Payment on SasPay, activated automatically." : "Paiement sur SasPay, activation automatique."}</li>
            </ul>
          </div>
        </section>

        <section className="kl-section kl-light" aria-labelledby="kl-faq-title">
          <div className="kl-wrap kl-narrow">
            <h2 id="kl-faq-title">{en ? "Your questions" : "Vos questions"}</h2>
            <div className="kl-faq">
              {faq.map(([question, answer]) => (
                <details key={question}>
                  <summary>{question}</summary>
                  <p>{answer}</p>
                </details>
              ))}
            </div>
            <p className="kl-contact">
              {en ? "Another question?" : "Une autre question ?"}{" "}
              <a href="tel:+22670271810"><Phone size={16} aria-hidden="true" />+226 70 27 18 10</a>{" "}
              <a href="mailto:kora.contact1@gmail.com"><Mail size={16} aria-hidden="true" />kora.contact1@gmail.com</a>
            </p>
          </div>
        </section>

        <section className="kl-final" aria-labelledby="kl-final-title">
          <div className="kl-wrap">
            <h2 id="kl-final-title">{en ? "Publish your first talent today." : "Publiez votre premier talent aujourd'hui."}</h2>
            <Cta en={en} />
            <CtaNote en={en} />
          </div>
        </section>
      </main>

      <footer className="kl-footer">
        <div className="kl-wrap kl-footer-grid">
          <p className="kl-footer-brand"><img src={koraLogo} alt="" width="24" height="24" loading="lazy" />KORA · Ouagadougou, Burkina Faso</p>
          <p><Link to="/categories">{en ? "Looking for a talent? Browse categories" : "Vous cherchez un talent ? Parcourir les catégories"}</Link></p>
          <nav className="kl-footer-links" aria-label={en ? "Legal" : "Informations légales"}>
            <Link to="/conditions">{en ? "Terms" : "Conditions"}</Link>
            <Link to="/cgv">CGV</Link>
            <Link to="/confidentialite">{en ? "Privacy" : "Confidentialité"}</Link>
            <Link to="/cookies">Cookies</Link>
            <Link to="/mentions-legales">{en ? "Legal notice" : "Mentions légales"}</Link>
            <Link to="/contact">Contact</Link>
          </nav>
        </div>
      </footer>
    </div>
  )
}
