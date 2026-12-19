import { useRef } from "react"
import { Link } from "react-router-dom"
import {
  ArrowRight, BellRing, CalendarDays, Check, Eye, Link2, Mail, MapPin, MessageCircle,
  Phone, Plus, Share2, UserRoundPen, Wallet,
} from "lucide-react"
import koraLogo from "@/assets/kora-logo.svg"
import useLandingEffects from "./useLandingEffects.js"

// Landing manager, rendue à l'identique par l'application et par le
// pré-rendu du build (scripts/prerender-landing.mjs). Les apparitions au
// défilement sont en CSS (animation-timeline), donc visibles sans JavaScript ;
// les effets à la souris et les compteurs passent par useLandingEffects.

export const SIGNUP_PATH = "/register?role=manager"
const PLAN_ORDER = ["FREE", "PRO", "BUSINESS"]
const CATEGORIES = [
  "Musique & Spectacle", "Humour & Animation", "Mode & Mannequinat", "Cinéma & Audiovisuel", "Voix & Doublage",
  "Événementiel", "Contenu & Influence", "Culture & Traditions", "Beauté & Image", "Sport",
  "Créatif & Design", "Gastronomie & Traiteur", "Marketing & Communication", "Formation & Éducation",
  "Technologie & Digital", "Santé & Bien-être", "Business & Stratégie", "Juridique & Conseil", "Finance & Comptabilité",
]

function Cta({ en, className = "" }) {
  return (
    <Link to={SIGNUP_PATH} className={`kl-cta ${className}`}>
      <span>{en ? "Create my manager space" : "Créer mon espace manager"}</span>
      <span className="kl-cta-arrow" aria-hidden="true"><ArrowRight size={18} /></span>
    </Link>
  )
}

function CtaNote({ en }) {
  return <p className="kl-cta-note">{en ? "30 days free, no payment · 0% commission" : "30 jours gratuits, sans paiement · 0 % de commission"}</p>
}

function formatPrice(value, en) {
  return new Intl.NumberFormat(en ? "en-GB" : "fr-FR", { maximumFractionDigits: 0 }).format(Number(value || 0))
}

function talentLimit(plan, en) {
  if (plan.talent_limit === null || plan.talent_limit === undefined) return en ? "Unlimited talents" : "Talents illimités"
  const n = Number(plan.talent_limit)
  return `${n} talent${n > 1 ? "s" : ""}`
}

export function sortPlans(rows) {
  return (rows || [])
    .filter((plan) => PLAN_ORDER.includes(String(plan.id).toUpperCase()))
    .sort((a, b) => PLAN_ORDER.indexOf(String(a.id).toUpperCase()) - PLAN_ORDER.indexOf(String(b.id).toUpperCase()))
}

// Illustration de l'espace manager (formes neutres, aucune donnée réelle).
function HeroScene({ en }) {
  return (
    <div className="kl-scene" data-parallax aria-hidden="true">
      <div className="kl-orbit" />
      <div className="kl-phone" style={{ "--depth": 14 }}>
        <div className="kl-phone-notch" />
        <div className="kl-phone-cover" />
        <div className="kl-phone-head">
          <span className="kl-phone-avatar">K</span>
          <div>
            <strong>{en ? "Your talent" : "Votre talent"}</strong>
            <small>{en ? "Public profile" : "Fiche publique"}</small>
          </div>
        </div>
        <div className="kl-phone-chips">
          <span>Portfolio</span><span><Eye size={12} />{en ? "Fee" : "Cachet"}</span><span><MapPin size={12} />{en ? "City" : "Ville"}</span>
        </div>
        <div className="kl-phone-gallery"><i /><i /><i /><i /></div>
        <div className="kl-phone-share"><Share2 size={14} />{en ? "Share the link" : "Partager le lien"}</div>
      </div>
      <div className="kl-float kl-float-request" style={{ "--depth": 34 }}>
        <p className="kl-float-title"><BellRing size={14} />{en ? "New request" : "Nouvelle demande"}</p>
        <p><CalendarDays size={13} />{en ? "Date" : "Date"}<i /></p>
        <p><MapPin size={13} />{en ? "Place" : "Lieu"}<i /></p>
        <p><Wallet size={13} />Budget<i /></p>
        <div className="kl-float-actions"><span>{en ? "Accept" : "Accepter"}</span><span>{en ? "Reply" : "Répondre"}</span></div>
      </div>
      <div className="kl-float kl-float-chat" style={{ "--depth": -22 }}>
        <p className="kl-float-title"><MessageCircle size={14} />{en ? "Messages" : "Messagerie"}</p>
        <div className="kl-bubble"><i /><i /></div>
        <div className="kl-bubble is-out"><i /></div>
        <div className="kl-typing"><span /><span /><span /></div>
      </div>
    </div>
  )
}

export default function LandingView({ en, plans, languageControl = null }) {
  const rootRef = useRef(null)
  const sorted = sortPlans(plans)
  useLandingEffects(rootRef, sorted.length)

  const words = en
    ? [["Your", 0], ["talents,", 0], ["their", 0], ["requests", 0], ["and", 0], ["their", 0], ["fees,", 0], ["in", 1], ["one", 1], ["place.", 1]]
    : [["Vos", 0], ["talents,", 0], ["leurs", 0], ["demandes", 0], ["et", 0], ["leurs", 0], ["cachets,", 0], ["au", 1], ["même", 1], ["endroit.", 1]]
  const compare = en
    ? [
        ["Photos and videos sent one by one to every client.", "One profile per talent: photos, portfolio, category, city. You send a single link."],
        ["Requests get lost between messages and calls.", "Each request arrives with the date, place and budget. You accept it or reply: text, photos, voice notes."],
        ["The same fee explained to every new contact.", "The fee is shown on the profile, or hidden if you prefer to discuss it first."],
      ]
    : [
        ["Photos et vidéos envoyées une par une, à chaque client.", "Une fiche par talent : photos, portfolio, catégorie, ville. Vous envoyez un seul lien."],
        ["Les demandes se perdent entre les messages et les appels.", "Chaque demande arrive avec la date, le lieu et le budget. Vous acceptez ou vous répondez : texte, photos, vocaux."],
        ["Le même tarif expliqué à chaque nouveau contact.", "Le cachet est affiché sur la fiche, ou masqué si vous préférez en parler d'abord."],
      ]
  const steps = en
    ? [
        [UserRoundPen, "Create your manager space", "From your phone or a computer, in the browser. No payment for the 30-day trial."],
        [Plus, "Add a talent", "Photos, portfolio, category, city and fee, shown or hidden."],
        [Share2, "Share the link", "On WhatsApp, Facebook or by SMS. Requests arrive in KORA with a notification."],
      ]
    : [
        [UserRoundPen, "Créez votre espace manager", "Depuis votre téléphone ou un ordinateur, dans le navigateur. Aucun paiement pour l'essai de 30 jours."],
        [Plus, "Ajoutez un talent", "Photos, portfolio, catégorie, ville et cachet, affiché ou masqué."],
        [Share2, "Partagez son lien", "Sur WhatsApp, Facebook ou par SMS. Les demandes arrivent dans KORA avec une notification."],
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
  const half = Math.ceil(CATEGORIES.length / 2)
  const rows = [CATEGORIES.slice(0, half), CATEGORIES.slice(half)]

  return (
    <div className="kl-page" ref={rootRef}>
      <div className="kl-progress" aria-hidden="true" />
      <div className="kl-glow" aria-hidden="true" />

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
          <div className="kl-aurora" aria-hidden="true"><i /><i /><i /></div>
          <div className="kl-grain" aria-hidden="true" />
          <div className="kl-wrap kl-hero-grid">
            <div className="kl-hero-copy">
              <p className="kl-kicker kl-in" style={{ "--i": 0 }}><span className="kl-dot" />{en ? "For talent managers · Burkina Faso" : "Pour les managers de talents · Burkina Faso"}</p>
              <h1 id="kl-hero-title">
                {words.map(([word, gold], index) => (
                  <span key={word + index} className={`kl-word${gold ? " kl-gold" : ""}`} style={{ "--i": index + 1 }}>{word} </span>
                ))}
              </h1>
              <p className="kl-lead kl-in" style={{ "--i": 11 }}>{en ? "A professional profile for each talent, one link to send to your clients, and their booking requests filed with the date, place and budget." : "Une fiche pro pour chaque talent, un lien à envoyer à vos clients, et leurs demandes de réservation rangées avec la date, le lieu et le budget."}</p>
              <div className="kl-in" style={{ "--i": 12 }}>
                <Cta en={en} />
                <CtaNote en={en} />
              </div>
            </div>
            <HeroScene en={en} />
          </div>
        </section>

        <section className="kl-cats" aria-label={en ? "19 talent categories" : "19 catégories de talents"}>
          {rows.map((row, rowIndex) => (
            <div className={`kl-marquee${rowIndex ? " is-reverse" : ""}`} key={rowIndex} aria-hidden={rowIndex ? "true" : undefined}>
              {[...row, ...row].map((name, index) => <span key={name + index} aria-hidden={index >= row.length ? "true" : undefined}>{name}</span>)}
            </div>
          ))}
        </section>

        <section className="kl-section kl-light" aria-labelledby="kl-whatsapp-title">
          <div className="kl-wrap">
            <div className="kl-head kl-reveal">
              <p className="kl-eyebrow">{en ? "Without changing your habits" : "Sans changer vos habitudes"}</p>
              <h2 id="kl-whatsapp-title">{en ? <>Keep WhatsApp. Put <em>everything else</em> in KORA.</> : <>Gardez WhatsApp. Rangez <em>tout le reste</em> dans KORA.</>}</h2>
              <p className="kl-lead">{en ? "You keep talking to your clients where you already do. KORA keeps in order what a chat mixes up." : "Vous continuez à parler à vos clients là où vous le faites déjà. KORA garde en ordre ce qu'une discussion mélange."}</p>
            </div>
            <ul className="kl-compare">
              {compare.map(([before, after], index) => (
                <li className="kl-compare-row kl-reveal" key={before} style={{ "--i": index }}>
                  <p className="kl-before"><span>{en ? "Today" : "Aujourd'hui"}</span><s>{before}</s></p>
                  <span className="kl-compare-arrow" aria-hidden="true"><ArrowRight size={20} /></span>
                  <p className="kl-after"><span>{en ? "With KORA" : "Avec KORA"}</span><b><Check size={18} aria-hidden="true" />{after}</b></p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="kl-section" aria-labelledby="kl-link-title">
          <div className="kl-wrap kl-split">
            <div className="kl-reveal">
              <p className="kl-eyebrow">{en ? "Your network, your link" : "Votre réseau, votre lien"}</p>
              <h2 id="kl-link-title">{en ? <>Your clients stay <em>yours</em>.</> : <>Vos clients restent <em>les vôtres</em>.</>}</h2>
              <p className="kl-lead">{en ? "KORA doesn't promise you clients. You share your talent's link with the people who already contact you, and their requests reach you in order." : "KORA ne vous promet pas de clients. Vous partagez le lien de votre talent avec les personnes qui vous contactent déjà, et leurs demandes vous arrivent en ordre."}</p>
            </div>
            <ol className="kl-flow" aria-label={en ? "From link to request" : "Du lien à la demande"}>
              <li className="kl-flow-step kl-reveal" style={{ "--i": 0 }}><span className="kl-flow-icon"><Link2 size={20} /></span><div><strong>{en ? "You send the link" : "Vous envoyez le lien"}</strong><p>{en ? "On WhatsApp, Facebook or by SMS." : "Sur WhatsApp, Facebook ou par SMS."}</p></div></li>
              <li className="kl-flow-step kl-reveal" style={{ "--i": 1 }}><span className="kl-flow-icon"><UserRoundPen size={20} /></span><div><strong>{en ? "The client sends a request" : "Le client envoie sa demande"}</strong><p>{en ? "After creating a free account." : "Après avoir créé un compte gratuit."}</p></div></li>
              <li className="kl-flow-step kl-reveal" style={{ "--i": 2 }}><span className="kl-flow-icon"><BellRing size={20} /></span><div><strong>{en ? "You are notified" : "Vous êtes prévenu"}</strong><p>{en ? "And you answer from your space." : "Et vous répondez depuis votre espace."}</p></div></li>
            </ol>
          </div>
        </section>

        <section className="kl-section kl-light" aria-labelledby="kl-steps-title">
          <div className="kl-wrap kl-steps-grid">
            <div className="kl-steps-aside kl-reveal">
              <p className="kl-eyebrow">{en ? "Getting started" : "Pour commencer"}</p>
              <h2 id="kl-steps-title">{en ? <>Ready in <em>three steps</em></> : <>Prêt en <em>trois étapes</em></>}</h2>
              <p className="kl-lead">{en ? "19 categories, including music, comedy, modelling, voice-over, events and sport." : "19 catégories, dont musique, humour, mannequinat, doublage, événementiel et sport."}</p>
              <Cta en={en} />
            </div>
            <ol className="kl-stack">
              {steps.map(([Icon, title, text], index) => (
                <li className="kl-stack-card" style={{ "--i": index }} key={title}>
                  <span className="kl-stack-num" aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
                  <span className="kl-stack-icon"><Icon size={22} aria-hidden="true" /></span>
                  <h3>{title}</h3>
                  <p>{text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section id="tarifs" className="kl-section" aria-labelledby="kl-pricing-title">
          <div className="kl-wrap">
            <div className="kl-head kl-head-center kl-reveal">
              <p className="kl-eyebrow">{en ? "Pricing" : "Tarifs"}</p>
              <h2 id="kl-pricing-title">{en ? <>Start <em>free</em>, upgrade if you need to</> : <>Commencez <em>gratuitement</em>, évoluez si besoin</>}</h2>
              <p className="kl-lead">{en ? "Pro or Business are chosen later, from your space." : "Pro ou Business se choisissent plus tard, depuis votre espace."}</p>
            </div>
            {sorted.length > 0 && (
              <ul className="kl-plans" data-tilt-group>
                {sorted.map((plan, index) => {
                  const id = String(plan.id).toUpperCase()
                  const features = Array.isArray(plan.features) ? plan.features.filter((item) => typeof item === "string" && item.trim()) : []
                  return (
                    <li className="kl-plan-cell kl-reveal" key={plan.id} style={{ "--i": index }}>
                      <div className={`kl-plan${id === "PRO" ? " is-pro" : ""}`} data-tilt>
                        {id === "PRO" && <span className="kl-plan-badge">{en ? "For 2–3 talents" : "Pour 2 à 3 talents"}</span>}
                        <h3>{planNames[id] || plan.name}</h3>
                        <p className="kl-price"><strong data-count={Number(plan.price) || 0}>{formatPrice(plan.price, en)}</strong> FCFA{Number(plan.price) > 0 ? (en ? " / 30 days" : " / 30 jours") : ""}</p>
                        <p className="kl-plan-limit">{talentLimit(plan, en)}{id === "FREE" && plan.trial_days ? (en ? ` · ${plan.trial_days}-day trial` : ` · essai de ${plan.trial_days} jours`) : ""}</p>
                        <ul>
                          {features.map((feature) => <li key={feature}><Check size={15} aria-hidden="true" />{feature}</li>)}
                        </ul>
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
            <ul className="kl-money kl-reveal">
              <li><Check size={18} aria-hidden="true" />{en ? "0% commission: your fees are paid outside KORA." : "0 % de commission : vos cachets se règlent hors de KORA."}</li>
              <li><Check size={18} aria-hidden="true" />{en ? "No automatic renewal." : "Pas de renouvellement automatique."}</li>
              <li><Check size={18} aria-hidden="true" />{en ? "Payment on SasPay, activated automatically." : "Paiement sur SasPay, activation automatique."}</li>
            </ul>
            <div className="kl-center kl-reveal"><Cta en={en} /></div>
          </div>
        </section>

        <section className="kl-section kl-light" aria-labelledby="kl-faq-title">
          <div className="kl-wrap kl-narrow">
            <div className="kl-head kl-head-center kl-reveal">
              <p className="kl-eyebrow">FAQ</p>
              <h2 id="kl-faq-title">{en ? <>Your <em>questions</em></> : <>Vos <em>questions</em></>}</h2>
            </div>
            <div className="kl-faq">
              {faq.map(([question, answer], index) => (
                <details key={question} className="kl-reveal" style={{ "--i": index }}>
                  <summary>{question}<span className="kl-faq-plus" aria-hidden="true"><Plus size={18} /></span></summary>
                  <p>{answer}</p>
                </details>
              ))}
            </div>
            <p className="kl-contact kl-reveal">
              {en ? "Another question?" : "Une autre question ?"}{" "}
              <a href="tel:+22670271810"><Phone size={16} aria-hidden="true" />+226 70 27 18 10</a>{" "}
              <a href="mailto:kora.contact1@gmail.com"><Mail size={16} aria-hidden="true" />kora.contact1@gmail.com</a>
            </p>
          </div>
        </section>

        <section className="kl-final" aria-labelledby="kl-final-title">
          <div className="kl-rings" aria-hidden="true"><i /><i /><i /></div>
          <div className="kl-wrap kl-reveal">
            <h2 id="kl-final-title">{en ? <>Publish your first talent <em>today</em>.</> : <>Publiez votre premier talent <em>aujourd'hui</em>.</>}</h2>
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
