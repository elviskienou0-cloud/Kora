import { useEffect, useState } from "react"
import { BellRing, CalendarDays, Check, CircleCheckBig, MapPin, MessageCircle, Star, UserRoundPen, Wallet } from "lucide-react"
import { useI18n } from "@/i18n/kora-i18n.jsx"
import Reveal, { useInView } from "./Reveal.jsx"

const DURATION = 3600

// Une réservation racontée de bout en bout, en quatre temps qui défilent seuls
// (pause au survol, étapes cliquables). Illustration générique : aucun nom,
// montant ou avis réel n'est affiché.
export default function HomeStory() {
  const { language } = useI18n()
  const en = language === "en"
  const [ref, inView] = useInView({ threshold: 0.35 })
  const [step, setStep] = useState(0)
  const [paused, setPaused] = useState(false)

  const steps = en
    ? [
        [UserRoundPen, "You publish the profile", "Photos, portfolio, category, fee shown or on request."],
        [BellRing, "A client sends a request", "Type of service, dates, location and budget arrive in your space."],
        [MessageCircle, "You talk and accept", "Questions, details, then one click to accept."],
        [CircleCheckBig, "The service happens", "The project is followed to the end, then the client leaves a review."],
      ]
    : [
        [UserRoundPen, "Vous publiez la fiche", "Photos, portfolio, catégorie, cachet affiché ou sur demande."],
        [BellRing, "Un client envoie sa demande", "Prestation, dates, lieu et budget arrivent dans votre espace."],
        [MessageCircle, "Vous échangez et acceptez", "Questions, précisions, puis un clic pour accepter."],
        [CircleCheckBig, "La prestation a lieu", "Le projet est suivi jusqu'au bout, puis le client laisse son avis."],
      ]

  useEffect(() => {
    if (!inView || paused || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return undefined
    const timer = window.setTimeout(() => setStep((current) => (current + 1) % steps.length), DURATION)
    return () => window.clearTimeout(timer)
  }, [inView, paused, step, steps.length])

  return (
    <section id="kh-story" className="kh-section kh-story" aria-labelledby="kh-story-title">
      <div className="kh-container">
        <Reveal className="kh-head">
          <p className="kh-eyebrow">{en ? "How it works" : "Comment ça marche"}</p>
          <h2 id="kh-story-title" className="kh-title">{en ? <>One booking, <em>from start to finish.</em></> : <>Une réservation, <em>de A à Z.</em></>}</h2>
        </Reveal>
        <div className="kh-story-grid" ref={ref} onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
          <ol className="kh-story-steps">
            {steps.map(([Icon, title, text], index) => (
              <li key={title}>
                <button type="button" className={`kh-story-step ${index === step ? "is-active" : ""} ${index < step ? "is-done" : ""}`} onClick={() => setStep(index)} aria-current={index === step ? "step" : undefined}>
                  <span className="kh-story-icon"><Icon size={20} aria-hidden="true" /></span>
                  <span className="kh-story-copy"><strong>{title}</strong><span>{text}</span></span>
                  <span className="kh-story-bar" aria-hidden="true"><span key={`${step}-${index}`} /></span>
                </button>
              </li>
            ))}
          </ol>

          <div className="kh-story-stage" aria-live="polite">
            <div className="kh-device">
              <div className="kh-device-top"><span>KORA</span><span>{en ? "Manager space" : "Espace manager"}</span></div>

              <div className={`kh-scene ${step === 0 ? "is-on" : ""}`} aria-hidden={step !== 0}>
                <div className="kh-profile-cover" />
                <div className="kh-profile-row"><span className="kh-avatar">K</span><div><p className="kh-strong">{en ? "Your talent" : "Votre talent"}</p><p className="kh-soft">{en ? "Category · City" : "Catégorie · Ville"}</p></div></div>
                <div className="kh-gallery"><i /><i /><i /></div>
                <span className="kh-tag kh-pop"><Check size={14} aria-hidden="true" />{en ? "Published" : "Publié"}</span>
              </div>

              <div className={`kh-scene ${step === 1 ? "is-on" : ""}`} aria-hidden={step !== 1}>
                <div className="kh-notif kh-pop"><BellRing size={16} aria-hidden="true" /><span><strong>{en ? "New request" : "Nouvelle demande"}</strong><small>{en ? "for your talent" : "pour votre talent"}</small></span></div>
                <div className="kh-form">
                  <p><CalendarDays size={15} aria-hidden="true" />{en ? "Dates" : "Dates"}<i /></p>
                  <p><MapPin size={15} aria-hidden="true" />{en ? "Location" : "Lieu"}<i /></p>
                  <p><Wallet size={15} aria-hidden="true" />{en ? "Budget" : "Budget"}<i /></p>
                </div>
              </div>

              <div className={`kh-scene ${step === 2 ? "is-on" : ""}`} aria-hidden={step !== 2}>
                <div className="kh-msg kh-msg-in"><i /><i /></div>
                <div className="kh-msg kh-msg-out"><i /></div>
                <div className="kh-msg kh-msg-in"><i /></div>
                <span className="kh-accept kh-pop"><Check size={16} aria-hidden="true" />{en ? "Request accepted" : "Demande acceptée"}</span>
              </div>

              <div className={`kh-scene ${step === 3 ? "is-on" : ""}`} aria-hidden={step !== 3}>
                <div className="kh-done kh-pop"><CircleCheckBig size={42} aria-hidden="true" /><p className="kh-strong">{en ? "Service completed" : "Prestation terminée"}</p></div>
                <div className="kh-stars" aria-hidden="true">{[0, 1, 2, 3, 4].map((i) => <Star key={i} size={22} style={{ "--kh-s": i }} />)}</div>
                <p className="kh-soft kh-center">{en ? "The client's review appears on the profile." : "L'avis du client s'affiche sur la fiche."}</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
