import { useEffect, useRef, useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import { toast } from "sonner"
import koraLogo from "@/assets/kora-logo.svg"
import { useAuth } from "@/lib/AuthContext"
import { useI18n } from "@/i18n/kora-i18n.jsx"

const REGISTER_MANAGER = "/register?role=manager"
const REGISTER_CLIENT = "/register?role=client"
export const PLAN_ORDER = ["FREE", "PRO", "BUSINESS"]

export function useLandingLang() {
  const { language, setLanguage } = useI18n()
  const en = language === "en"
  return { en, L: (fr, english) => (en ? english : fr), toggle: () => setLanguage(en ? "fr" : "en") }
}

const reducedMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches

// Progression 0 → 1 d'un élément dans la fenêtre, pour les lignes qui se dessinent.
function useScrollProgress(ref, { start = 0.85, span = 0.6 } = {}) {
  useEffect(() => {
    const node = ref.current
    if (!node) return undefined
    if (reducedMotion()) { node.style.setProperty("--p", "1"); return undefined }
    let frame = 0
    const update = () => {
      frame = 0
      const rect = node.getBoundingClientRect()
      const vh = window.innerHeight
      const p = Math.min(1, Math.max(0, (vh * start - rect.top) / (rect.height + vh * span)))
      node.style.setProperty("--p", p.toFixed(3))
    }
    const onScroll = () => { if (!frame) frame = window.requestAnimationFrame(update) }
    update()
    window.addEventListener("scroll", onScroll, { passive: true })
    window.addEventListener("resize", onScroll)
    return () => {
      window.removeEventListener("scroll", onScroll)
      window.removeEventListener("resize", onScroll)
      if (frame) window.cancelAnimationFrame(frame)
    }
  }, [ref, start, span])
}

// Compte d'une valeur vers une autre quand l'élément devient visible.
function useCountTo(ref, from, to, duration = 1400) {
  const [value, setValue] = useState(reducedMotion() ? to : from)
  useEffect(() => {
    const node = ref.current
    if (!node || reducedMotion() || !("IntersectionObserver" in window)) { setValue(to); return undefined }
    let frame = 0
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return
      observer.disconnect()
      const t0 = performance.now()
      const tick = (now) => {
        const k = Math.min(1, (now - t0) / duration)
        const eased = 1 - Math.pow(1 - k, 3)
        setValue(Math.round(from + (to - from) * eased))
        if (k < 1) frame = window.requestAnimationFrame(tick)
      }
      frame = window.requestAnimationFrame(tick)
    }, { threshold: 0.5 })
    observer.observe(node)
    return () => { observer.disconnect(); if (frame) window.cancelAnimationFrame(frame) }
  }, [ref, from, to, duration])
  return value
}

const trialText = (days, en) => (days ? (en ? `${days}-day free trial` : `${days} jours d'essai gratuit`) : (en ? "Free trial" : "Essai gratuit"))

export function LandingHeader() {
  const { en, L, toggle } = useLandingLang()
  const [scrolled, setScrolled] = useState(false)
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8)
    onScroll()
    window.addEventListener("scroll", onScroll, { passive: true })
    return () => window.removeEventListener("scroll", onScroll)
  }, [])
  return (
    <header className={`kl-header ${scrolled ? "is-scrolled" : ""}`}>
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
          <button type="button" className="kl-lang" onClick={toggle} aria-label={L("Switch to English", "Passer en français")}>{en ? "FR" : "EN"}</button>
          <Link to="/login" className="kl-btn kl-btn-line kl-btn-sm kl-login">{L("Se connecter", "Log in")}</Link>
          <Link to={REGISTER_MANAGER} className="kl-btn kl-btn-gold kl-btn-sm">{L("Essai gratuit", "Free trial")}</Link>
        </div>
      </div>
    </header>
  )
}

// Contenu commun des écrans du téléphone (maquette, données d'exemple).
function RequestCard({ L, className = "", children }) {
  return (
    <div className={`kl-card ${className}`} style={{ position: "relative" }}>
      <div className="kl-card-head"><span>{L("Pour : votre talent", "For: your talent")}</span><span className="kl-tag">{L("Nouvelle", "New")}</span></div>
      <p className="kl-card-title">{L("Concert de mariage", "Wedding concert")}</p>
      <div className="kl-rows">
        <div><span>{L("Date", "Date")}</span><span>{L("Samedi, 20 h", "Saturday, 8 pm")}</span></div>
        <div><span>{L("Lieu", "Location")}</span><span>Ouagadougou</span></div>
        <div><span>{L("Budget", "Budget")}</span><span>{L("Indiqué par le client", "Set by the client")}</span></div>
      </div>
      {children}
    </div>
  )
}

const Skel = () => <div className="kl-skel"><i /><div><span className="kl-bar" /><span className="kl-bar is-short" /></div></div>

export function LandingHero({ trialDays, ctaRef }) {
  const { en, L } = useLandingLang()
  const words = en
    ? [["Your", 0], ["talents.", 0], ["Their", 0], ["bookings.", 0], ["One", 1], ["app.", 1]]
    : [["Vos", 0], ["talents.", 0], ["Leurs", 0], ["réservations.", 0], ["Une", 1], ["seule", 1], ["app.", 1]]
  return (
    <section className="kl-hero" aria-labelledby="kl-hero-title">
      <div className="kl-hero-glow" aria-hidden="true" />
      <div className="kl-wrap" style={{ position: "relative" }}>
        <p className="kl-kicker kl-fade"><span className="kl-live" aria-hidden="true" />{L("Pour les managers de talents", "For talent managers")}</p>
        <h1 id="kl-hero-title" aria-label={words.map(([w]) => w).join(" ")}>
          {words.map(([word, dim], index) => (
            <span key={word + index} aria-hidden="true">
              <span className={`kl-word ${dim ? "is-dim" : ""}`}><span style={{ "--i": index }}>{word}</span></span>{index < words.length - 1 ? " " : ""}
            </span>
          ))}
        </h1>
        <p className="kl-hero-lead kl-fade" style={{ "--d": "650ms" }}>
          {L(
            "Créez la fiche de chaque artiste, recevez les demandes des organisateurs avec dates, lieu et budget, et répondez depuis votre téléphone.",
            "Build a profile for each artist, receive organisers' requests with dates, location and budget, and reply from your phone.",
          )}
        </p>
        <div className="kl-hero-cta kl-fade" style={{ "--d": "780ms" }} ref={ctaRef}>
          <Link to={REGISTER_MANAGER} className="kl-btn kl-btn-gold kl-btn-lg">{L("Démarrer l'essai gratuit", "Start the free trial")} <span className="kl-btn-arrow" aria-hidden="true">→</span></Link>
          <Link to={REGISTER_CLIENT} className="kl-link kl-muted">{L("Je cherche un talent", "I'm looking for a talent")} <span aria-hidden="true">→</span></Link>
        </div>
        <p className="kl-hero-facts kl-fade" style={{ "--d": "900ms" }}>
          <span>{trialText(trialDays, en)}, {L("sans payer", "no payment")}</span>
          <span>{L("0 % de commission", "0% commission")}</span>
          <span>{L("Paiement Mobile Money", "Mobile Money payment")}</span>
        </p>

        <figure className="kl-hero-stage" style={{ margin: "clamp(40px, 7vw, 72px) auto 0" }}>
          <div className="kl-float kl-float-a" style={{ "--d": "1.4s" }} aria-hidden="true">
            <span className="kl-float-dot is-gold">K</span><span><b>{L("Nouvelle demande", "New request")}</b><small>{L("Concert de mariage", "Wedding concert")}</small></span>
          </div>
          <div className="kl-float kl-float-b" style={{ "--d": "2.1s" }} aria-hidden="true">
            <span className="kl-float-dot">✓</span><span><b>{L("Fiche partagée", "Profile shared")}</b><small>{L("par lien", "by link")}</small></span>
          </div>
          <div className="kl-float kl-float-c" style={{ "--d": "2.8s" }} aria-hidden="true">
            <span className="kl-float-dot">0 %</span><span><b>{L("Commission", "Commission")}</b><small>{L("sur vos cachets", "on your fees")}</small></span>
          </div>
          <div className="kl-float kl-float-d" style={{ "--d": "3.5s" }} aria-hidden="true">
            <span className="kl-float-dot">✉</span><span><b>{L("Message lu", "Message read")}</b><small>{L("par le client", "by the client")}</small></span>
          </div>
          <div className="kl-phone" aria-hidden="true">
            <div className="kl-screen kl-demo">
              <span className="kl-notch" />
              <div className="kl-app">
                <p className="kl-app-title">{L("Demandes", "Requests")}</p>
                <p className="kl-app-sub">{L("Aujourd'hui", "Today")}</p>
                <RequestCard L={L} className="kl-card-new">
                  <span className="kl-accepted">✓ {L("Acceptée", "Accepted")}</span>
                  <div className="kl-actions"><span className="kl-press">{L("Accepter", "Accept")}</span><span>{L("Répondre", "Reply")}</span></div>
                </RequestCard>
                <div className="kl-bubble is-in kl-bubble-reply">{L("Merci ! On fixe les détails ?", "Thanks! Shall we settle the details?")}</div>
                <Skel /><Skel />
              </div>
            </div>
          </div>
          <figcaption className="kl-mock-label">{L("Maquette d'illustration, données d'exemple", "Illustrative mock-up, sample data")}</figcaption>
        </figure>
      </div>
    </section>
  )
}

export function LandingMarquee({ categories }) {
  const { L } = useLandingLang()
  if (!categories.length) return null
  const loop = [...categories, ...categories]
  return (
    <div className="kl-marquee" role="region" aria-label={L("Catégories de talents sur KORA", "Talent categories on KORA")}>
      <p className="kl-marquee-track" aria-hidden="true">
        {loop.map((name, index) => <span key={name + index}>{name}</span>)}
      </p>
      <p style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)" }}>{categories.join(", ")}</p>
    </div>
  )
}

// Les quatre écrans racontés au défilement.
function SceneScreen({ index, L }) {
  if (index === 0) return (
    <div className="kl-app">
      <div className="kl-profile-cover" />
      <span className="kl-avatar">A</span>
      <p className="kl-card-title" style={{ padding: "0 4px" }}>{L("Votre talent", "Your talent")}</p>
      <div className="kl-chips" style={{ padding: "0 4px" }}><span>{L("Musique", "Music")}</span><span>Ouagadougou</span><span>{L("Cachet sur demande", "Fee on request")}</span></div>
      <div className="kl-grid3"><i /><i /><i /><i /><i /><i /></div>
      <span className="kl-share">{L("Partager la fiche", "Share the profile")}</span>
    </div>
  )
  if (index === 1) return (
    <div className="kl-app">
      <p className="kl-app-title">{L("Demandes", "Requests")}</p>
      <div className="kl-bell"><b>1</b></div>
      <RequestCard L={L}><div className="kl-actions"><span>{L("Accepter", "Accept")}</span><span>{L("Répondre", "Reply")}</span></div></RequestCard>
    </div>
  )
  if (index === 2) return (
    <div className="kl-app" style={{ gap: 8 }}>
      <p className="kl-app-title">{L("Messages", "Messages")}</p>
      <p className="kl-app-sub">{L("Concert de mariage", "Wedding concert")}</p>
      <div className="kl-bubble is-in">{L("Bonjour, vous êtes libres samedi ?", "Hi, are you free on Saturday?")}</div>
      <div className="kl-bubble is-out">{L("Oui, à partir de 20 h.", "Yes, from 8 pm.")}</div>
      <div className="kl-bubble is-in">{L("Parfait. Le lieu est à Ouaga 2000.", "Great. The venue is in Ouaga 2000.")}</div>
      <div className="kl-bubble is-out">{L("Noté, on vous envoie le programme.", "Noted, we'll send the programme.")}</div>
      <span className="kl-typing"><i /><i /><i /></span>
    </div>
  )
  return (
    <div className="kl-app">
      <p className="kl-app-title">{L("Projet", "Project")}</p>
      <RequestCard L={L}><span className="kl-accepted" style={{ animation: "none" }}>✓ {L("Acceptée", "Accepted")}</span></RequestCard>
      <div className="kl-card">
        <div className="kl-card-head"><span>{L("Suivi", "Follow-up")}</span><span className="kl-tag is-white">{L("En cours", "In progress")}</span></div>
        <div className="kl-rows">
          <div><span>{L("Demande", "Request")}</span><span>✓</span></div>
          <div><span>{L("Accord", "Agreement")}</span><span>✓</span></div>
          <div><span>{L("Prestation", "Performance")}</span><span>…</span></div>
          <div><span>{L("Avis du client", "Client review")}</span><span>…</span></div>
        </div>
      </div>
    </div>
  )
}

export function LandingStory() {
  const { L } = useLandingLang()
  const [active, setActive] = useState(0)
  const stepRefs = useRef([])
  const steps = [
    [L("Une fiche pro pour chaque talent", "A professional profile for each talent"), L("Photos, portfolio, catégorie et ville sur une page. Vous envoyez un lien à l'organisateur au lieu d'une série de captures. Le cachet s'affiche, ou reste sur demande.", "Photos, portfolio, category and city on one page. Send the organiser a link instead of a pile of screenshots. Show your fee, or keep it on request.")],
    [L("Des demandes complètes, et une alerte", "Complete requests, with an alert"), L("Le client indique la prestation, les dates, le lieu et son budget avant de vous écrire. Une notification vous prévient dès qu'elle arrive.", "The client gives the service, dates, location and budget before writing. A notification tells you as soon as it lands.")],
    [L("La discussion au même endroit", "The conversation in one place"), L("Une messagerie par demande, avec accusés de lecture. Plus besoin de retrouver qui a dit quoi dans vos appels.", "One chat per request, with read receipts. No more digging through calls to find who said what.")],
    [L("Le suivi jusqu'à l'avis", "Follow-up until the review"), L("Vous acceptez, la prestation se prépare, et le client laisse son avis sur la fiche du talent à la fin.", "You accept, the booking gets ready, and the client leaves a review on the talent's profile at the end.")],
  ]

  useEffect(() => {
    if (!("IntersectionObserver" in window)) return undefined
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) setActive(Number(entry.target.dataset.index))
      })
    }, { rootMargin: "-45% 0px -45% 0px" })
    stepRefs.current.forEach((node) => node && observer.observe(node))
    return () => observer.disconnect()
  }, [])

  return (
    <section id="fonctions" className="kl-section kl-light" aria-labelledby="kl-story-title">
      <div className="kl-wrap">
        <div className="kl-head kl-reveal">
          <p className="kl-kicker">{L("Ce que KORA fait pour vous", "What KORA does for you")}</p>
          <h2 id="kl-story-title">{L("Moins de messages perdus, plus de dates calées.", "Fewer lost messages, more confirmed dates.")}</h2>
        </div>
        <div className="kl-story">
          <ol className="kl-story-steps">
            {steps.map(([title, text], index) => (
              <li
                key={title}
                data-index={index}
                ref={(node) => { stepRefs.current[index] = node }}
                className={`kl-story-step ${active === index ? "is-active" : ""}`}
              >
                <span className="kl-story-num">{String(index + 1).padStart(2, "0")}</span>
                <h3>{title}</h3>
                <p className="kl-muted">{text}</p>
                <div className="kl-story-mock" aria-hidden="true">
                  <div className="kl-phone"><div className="kl-screen"><span className="kl-notch" /><div className="kl-scene is-on" style={{ position: "absolute", inset: 0 }}><SceneScreen index={index} L={L} /></div></div></div>
                </div>
              </li>
            ))}
          </ol>
          <div className="kl-story-aside" aria-hidden="true">
            <div className="kl-story-sticky">
              <span className="kl-story-progress"><i style={{ "--p": (active + 1) / steps.length }} /></span>
              <div className="kl-phone">
                <div className="kl-screen">
                  <span className="kl-notch" />
                  {steps.map((_, index) => (
                    <div key={index} className={`kl-scene ${active === index ? "is-on" : ""}`} style={{ position: "absolute", inset: 0 }}>
                      <SceneScreen index={index} L={L} />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
        <p className="kl-muted" style={{ marginTop: 28, fontSize: 13 }}>{L("Écrans : maquettes d'illustration, données d'exemple.", "Screens: illustrative mock-ups, sample data.")}</p>
      </div>
    </section>
  )
}

export function LandingZero({ trialDays }) {
  const { en, L } = useLandingLang()
  const numRef = useRef(null)
  const stepsRef = useRef(null)
  // Effet de compteur qui descend jusqu'à 0 ; ce n'est pas un taux du marché.
  const value = useCountTo(numRef, 9, 0, 1200)
  useScrollProgress(stepsRef, { start: 0.8, span: 0.2 })
  const [seen, setSeen] = useState([false, false, false])
  const itemRefs = useRef([])
  useEffect(() => {
    if (!("IntersectionObserver" in window) || reducedMotion()) { setSeen([true, true, true]); return undefined }
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) setSeen((prev) => prev.map((v, i) => v || i === Number(entry.target.dataset.index)))
      })
    }, { rootMargin: "0px 0px -30% 0px" })
    itemRefs.current.forEach((node) => node && observer.observe(node))
    return () => observer.disconnect()
  }, [])

  const steps = [
    [L("Créez votre compte manager", "Create your manager account"), en ? `Email and password. ${trialDays ? `The ${trialDays}-day trial` : "The free trial"} starts right away, with no payment.` : `Email et mot de passe. ${trialDays ? `L'essai de ${trialDays} jours` : "L'essai gratuit"} démarre tout de suite, sans payer.`],
    [L("Publiez votre premier talent", "Publish your first talent"), L("Ajoutez ses photos et son portfolio, puis partagez sa fiche avec vos contacts.", "Add photos and a portfolio, then share the profile with your contacts.")],
    [L("Répondez aux demandes", "Answer requests"), L("Acceptez, discutez avec le client et suivez la prestation jusqu'à son avis.", "Accept, talk with the client and follow the booking until their review.")],
  ]

  return (
    <section className="kl-section" aria-labelledby="kl-zero-title">
      <div className="kl-wrap">
        <div className="kl-zero kl-reveal">
          <p className="kl-zero-num" ref={numRef} aria-label="0 %">{value}<small>%</small></p>
          <div>
            <h2 id="kl-zero-title">{L("de commission sur vos cachets.", "commission on your fees.")}</h2>
            <p className="kl-muted">{L("Vous fixez votre prix et le client vous paie directement. KORA facture seulement l'abonnement du manager.", "You set your price and the client pays you directly. KORA only charges the manager's subscription.")}</p>
          </div>
        </div>

        <div className="kl-head kl-reveal" style={{ marginTop: "clamp(88px, 12vw, 150px)" }}>
          <p className="kl-kicker">{L("Pour démarrer", "Getting started")}</p>
          <h2>{L("Trois étapes, depuis votre téléphone.", "Three steps, from your phone.")}</h2>
        </div>
        <ol className="kl-steps" ref={stepsRef}>
          <span className="kl-steps-line" aria-hidden="true"><i /></span>
          {steps.map(([title, text], index) => (
            <li key={title} data-index={index} ref={(node) => { itemRefs.current[index] = node }} className={`kl-step kl-reveal ${seen[index] ? "is-in" : ""}`} style={{ "--d": `${index * 120}ms` }}>
              <small>{L("Étape", "Step")} {index + 1}</small>
              <h3>{title}</h3>
              <p className="kl-muted">{text}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}

function PlanPrice({ price, en }) {
  const ref = useRef(null)
  const value = useCountTo(ref, 0, price, 1100)
  return <span ref={ref} className="kl-plan-num">{new Intl.NumberFormat(en ? "en-GB" : "fr-FR", { maximumFractionDigits: 0 }).format(value)}</span>
}

export function LandingPricing({ plans, loading }) {
  const { en, L } = useLandingLang()
  const navigate = useNavigate()
  const { user } = useAuth()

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
              : plans.map((plan, index) => {
                const id = String(plan.id).toUpperCase()
                const main = id === "PRO"
                const free = id === "FREE"
                const price = Number(plan.price || 0)
                const trial = Number(plan.trial_days) || 0
                const features = Array.isArray(plan.features) ? plan.features.filter((item) => typeof item === "string" && item.trim()) : []
                return (
                  <article key={id} className={`kl-plan kl-reveal ${main ? "is-main" : ""}`} style={{ "--d": `${index * 120}ms` }} aria-labelledby={`kl-plan-${id}`}>
                    <p className="kl-plan-name" id={`kl-plan-${id}`}>
                      {free ? L("Essai gratuit", "Free trial") : plan.name}
                      {main ? <span className="kl-plan-badge">{L("Recommandé", "Recommended")}</span> : null}
                    </p>
                    <p className="kl-plan-price">
                      <PlanPrice price={price} en={en} /> <span className="kl-muted kl-plan-unit">FCFA {free ? (trial ? (en ? `for ${trial} days` : `pendant ${trial} jours`) : "") : L("/ 30 jours", "/ 30 days")}</span>
                    </p>
                    <p className="kl-muted">{limit(plan)}</p>
                    <ul data-i18n-ignore>{features.map((feature) => <li key={feature}>{feature}</li>)}</ul>
                    <button type="button" className={`kl-btn kl-btn-block ${free ? "kl-btn-gold" : main ? "kl-btn-line" : "kl-btn-dark"}`} onClick={() => choose(id)}>
                      {free ? L("Démarrer l'essai", "Start the trial") : L(`Choisir ${plan.name}`, `Choose ${plan.name}`)}
                    </button>
                  </article>
                )
              })}
        </div>
        <p className="kl-plans-note kl-muted">
          {L("Les formules payantes s'activent automatiquement dès que SasPay confirme le paiement Mobile Money.", "Paid plans activate automatically once SasPay confirms the Mobile Money payment.")}{" "}
          <span className="kl-todo">{L("[À CONFIRMER : opérateurs acceptés par SasPay]", "[TO CONFIRM: operators accepted by SasPay]")}</span>
        </p>
      </div>
    </section>
  )
}

export function LandingFaq({ trialDays }) {
  const { en, L } = useLandingLang()
  const [open, setOpen] = useState(0)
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
          {items.map(([question, answer], index) => {
            const isOpen = open === index
            return (
              <div key={question} className={`kl-faq-item ${isOpen ? "is-open" : ""}`}>
                <button type="button" className="kl-faq-q" aria-expanded={isOpen} aria-controls={`kl-faq-${index}`} onClick={() => setOpen(isOpen ? -1 : index)}>
                  {question}<span className="kl-faq-icon" aria-hidden="true" />
                </button>
                <div className="kl-faq-a" id={`kl-faq-${index}`} role="region" aria-hidden={!isOpen}>
                  <div><p className="kl-muted">{answer}</p></div>
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}

export function LandingFinal({ trialDays, finalRef }) {
  const { en, L } = useLandingLang()
  return (
    <section className="kl-final" aria-labelledby="kl-final-title">
      <div className="kl-rings" aria-hidden="true"><i /><i /><i /></div>
      <div className="kl-wrap kl-reveal" ref={finalRef}>
        <h2 id="kl-final-title">{L("Votre premier talent en ligne aujourd'hui.", "Your first talent online today.")}</h2>
        <p className="kl-muted">{trialText(trialDays, en)}. {L("Aucun paiement pour commencer, 0 % de commission ensuite.", "No payment to start, 0% commission after.")}</p>
        <Link to={REGISTER_MANAGER} className="kl-btn kl-btn-gold kl-btn-lg">{L("Créer mon compte manager", "Create my manager account")} <span className="kl-btn-arrow" aria-hidden="true">→</span></Link>
        <p className="kl-client">
          <span className="kl-muted">{L("Vous organisez un événement ?", "Organising an event?")}</span>
          <Link to={REGISTER_CLIENT} className="kl-link">{L("Créer un compte client", "Create a client account")} <span aria-hidden="true">→</span></Link>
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
            <ul style={{ marginTop: 10 }}>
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
        <p className="kl-footer-legal">© {new Date().getFullYear()} KORA · Burkina Faso</p>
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
