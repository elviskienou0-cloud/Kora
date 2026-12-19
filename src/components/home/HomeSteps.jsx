import { useEffect, useRef } from "react"
import { useNavigate } from "react-router-dom"
import { ArrowRight, BellRing, Handshake, UserRoundPen } from "lucide-react"
import { useI18n } from "@/i18n/kora-i18n.jsx"
import Reveal from "./Reveal.jsx"

// Parcours manager : texte fixe à gauche, cartes empilées à droite (sticky CSS pur).
// Le JS n'ajoute qu'un léger effet de profondeur ; le contenu reste lisible sans lui.
export default function HomeSteps() {
  const navigate = useNavigate()
  const { language } = useI18n()
  const en = language === "en"
  const pileRef = useRef(null)

  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)")
    const cartes = Array.from(pileRef.current?.querySelectorAll(".kh-cmm-carte") || [])
    if (!cartes.length) return undefined
    const clamp = (value) => (value < 0 ? 0 : value > 1 ? 1 : value)
    let frame = 0
    const update = () => {
      frame = 0
      if (reduce.matches) {
        cartes.forEach((carte) => { carte.style.transform = ""; carte.style.opacity = "" })
        return
      }
      for (let i = 0; i < cartes.length - 1; i += 1) {
        const carte = cartes[i]
        const suivante = cartes[i + 1]
        const hauteur = carte.offsetHeight || 1
        const progression = clamp((carte.getBoundingClientRect().top + hauteur - suivante.getBoundingClientRect().top) / hauteur)
        carte.style.transform = `scale(${(1 - 0.05 * progression).toFixed(4)})`
        carte.style.opacity = (1 - 0.15 * progression).toFixed(4)
      }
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
        [UserRoundPen, "Create", "Build each talent's profile: photos, portfolio, category, city and fee, which you can hide. Share it with a link.", ["Photos", "Portfolio", "Hideable fee"]],
        [BellRing, "Receive", "Clients send complete requests: type of service, dates, location and budget. You are notified right away.", ["Dates", "Location", "Budget"]],
        [Handshake, "Close", "Chat with the client, accept the request and follow the project until delivery and the client's review.", ["Messaging", "Tracking", "Client review"]],
      ]
    : [
        [UserRoundPen, "Créez", "Montez la fiche de chaque talent : photos, portfolio, catégorie, ville et cachet, que vous pouvez masquer. Partagez-la par lien.", ["Photos", "Portfolio", "Cachet masquable"]],
        [BellRing, "Recevez", "Les clients envoient des demandes complètes : prestation, dates, lieu et budget. Vous êtes notifié tout de suite.", ["Dates", "Lieu", "Budget"]],
        [Handshake, "Concluez", "Échangez avec le client, acceptez la demande et suivez le projet jusqu'à la prestation et l'avis du client.", ["Messagerie", "Suivi", "Avis client"]],
      ]

  return (
    <section id="kh-steps" className="kh-section kh-cmm kh-light" aria-labelledby="kh-steps-title">
      <div className="kh-container">
        <div className="kh-cmm-grid">
          <Reveal className="kh-cmm-aside">
            <p className="kh-eyebrow">{en ? "How it works" : "Comment ça marche"}</p>
            <h2 id="kh-steps-title" className="kh-title">{en ? <>From the profile to the <em className="kh-accent">booking</em>, in three steps.</> : <>De la fiche à la <em className="kh-accent">réservation</em>, en trois étapes.</>}</h2>
            <p className="kh-lead">{en ? "Everything happens in the same manager space, on the web or in the Android app." : "Tout se passe dans le même espace manager, sur le web ou dans l'app Android."}</p>
            <button type="button" className="kh-btn kh-btn-gold" onClick={() => navigate("/register?role=manager")}>
              {en ? "Create my manager space" : "Créer mon espace manager"} <ArrowRight size={18} aria-hidden="true" />
            </button>
          </Reveal>
          <ol className="kh-cmm-pile" ref={pileRef}>
            {steps.map(([Icon, title, text, tags], index) => (
              <li className="kh-cmm-carte" style={{ "--i": index }} key={title}>
                <span className="kh-cmm-num" aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
                <div className="kh-cmm-body">
                  <span className="kh-cmm-icon"><Icon size={22} aria-hidden="true" /></span>
                  <h3>{title}</h3>
                  <p>{text}</p>
                  <ul className="kh-cmm-tags">
                    {tags.map((tag) => <li key={tag}>{tag}</li>)}
                  </ul>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  )
}
