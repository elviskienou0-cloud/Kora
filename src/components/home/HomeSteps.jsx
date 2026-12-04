import { useEffect, useRef } from "react"
import { BellRing, Handshake, UserRoundPen } from "lucide-react"
import { useI18n } from "@/i18n/kora-i18n.jsx"
import Reveal from "./Reveal.jsx"

// Parcours manager en 3 étapes ; la ligne dorée avance avec le défilement.
export default function HomeSteps() {
  const { language } = useI18n()
  const en = language === "en"
  const sectionRef = useRef(null)

  useEffect(() => {
    const section = sectionRef.current
    if (!section || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      section?.style.setProperty("--kh-progress", "1")
      return undefined
    }
    let frame = 0
    const update = () => {
      frame = 0
      const rect = section.getBoundingClientRect()
      const viewport = window.innerHeight
      const progress = Math.min(1, Math.max(0, (viewport * 0.85 - rect.top) / (rect.height * 0.9)))
      section.style.setProperty("--kh-progress", progress.toFixed(3))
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
  }, [])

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
    <section id="kh-steps" className="kh-section kh-steps" ref={sectionRef} aria-labelledby="kh-steps-title">
      <div className="kh-container">
        <Reveal className="kh-head">
          <p className="kh-eyebrow">{en ? "How it works" : "Comment ça marche"}</p>
          <h2 id="kh-steps-title" className="kh-title">{en ? "From the profile to the booking, in three steps." : "De la fiche à la réservation, en trois étapes."}</h2>
        </Reveal>
        <ol className="kh-steps-list">
          <span className="kh-steps-line" aria-hidden="true"><span /></span>
          {steps.map(([Icon, title, text], index) => (
            <Reveal as="li" key={title} className="kh-step" delay={index * 0.12}>
              <span className="kh-step-icon"><Icon size={22} aria-hidden="true" /></span>
              <p className="kh-step-num">0{index + 1}</p>
              <h3>{title}</h3>
              <p>{text}</p>
            </Reveal>
          ))}
        </ol>
      </div>
    </section>
  )
}
