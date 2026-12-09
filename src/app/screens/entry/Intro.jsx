import { useEffect, useRef, useState } from "react"
import { Link, useNavigate, useParams } from "react-router-dom"
import { BadgeCheck, CalendarCheck, Image, MessageCircle, Plus, Star, Users } from "lucide-react"

import { useTx } from "../../tx"
import { Screen } from "../../ui"
import { ROLE_KEY } from "./Start"

function Visual({ kind }) {
  const { tx } = useTx()
  if (kind === "talents") {
    return (
      <div className="ka-hero ka-intro-hero" style={{ justifyContent: "center", alignItems: "center" }}>
        <span className="ka-intro-tag">{tx("Exemple", "Example")}</span>
        <div className="ka-intro-ghost" style={{ transform: "translateX(-34px) rotate(-7deg)" }} />
        <div className="ka-intro-ghost" style={{ transform: "translateX(34px) rotate(7deg)" }} />
        <div className="ka-intro-card">
          <div className="ka-intro-cover" />
          <span className="ka-intro-avatar">AK</span>
          <span className="ka-row" style={{ gap: 6, justifyContent: "center", marginTop: 8 }}>
            <b style={{ fontSize: 17 }}>Aïcha K.</b>
            <BadgeCheck size={18} className="ka-ic-gold" />
          </span>
          <span className="ka-small" style={{ textAlign: "center" }}>{tx("Chanteuse · Ouagadougou", "Singer · Ouagadougou")}</span>
          <div className="ka-intro-stats">
            <span><b>4,9</b> <Star size={12} className="ka-ic-gold" fill="currentColor" /></span>
            <span><b>32</b> {tx("prestations", "bookings")}</span>
          </div>
          <span className="ka-intro-verified"><BadgeCheck size={14} /> {tx("Talent vérifié par KORA", "Verified by KORA")}</span>
        </div>
      </div>
    )
  }
  if (kind === "portfolio") {
    return (
      <div className="ka-hero ka-intro-hero">
        <span className="ka-intro-tag">{tx("Exemple", "Example")}</span>
        <div className="ka-row">
          <span className="ka-intro-avatar sm">AK</span>
          <span className="ka-grow" style={{ display: "flex", flexDirection: "column", gap: 2 }}>
            <span className="ka-row" style={{ gap: 4 }}><b>Aïcha K.</b><BadgeCheck size={15} className="ka-ic-gold" /></span>
            <span className="ka-small">{tx("24 projets · 18 avis", "24 projects · 18 reviews")}</span>
          </span>
        </div>
        <div className="ka-grid3" style={{ borderRadius: 14, overflow: "hidden", flex: 1, minHeight: 0 }}>
          {["var(--ka-ph)", "var(--ka-ph-2)", "var(--ka-ph-3)", "var(--ka-ph-3)", "var(--ka-ph)", "var(--ka-ph-2)"].map((c, i) => <div key={i} style={{ background: c, display: "flex", alignItems: "center", justifyContent: "center" }}>{i === 1 || i === 4 ? <Image size={18} className="ka-ic-dim" /> : null}</div>)}
        </div>
        <div className="ka-intro-review">
          <div className="ka-row" style={{ gap: 10 }}>
            <span className="ka-intro-avatar xs"><Star size={16} fill="currentColor" /></span>
            <span className="ka-grow" style={{ display: "flex", flexDirection: "column", gap: 2 }}>
              <b style={{ fontSize: 14 }}>{tx("Avis client", "Client review")}</b>
              <span className="ka-row ka-ic-gold" style={{ gap: 2 }}>{[1, 2, 3, 4, 5].map((n) => <Star key={n} size={12} fill="currentColor" />)}</span>
            </span>
          </div>
          <p className="ka-small" style={{ margin: "8px 0 0", color: "var(--ka-text)" }}>{tx("Les avis viennent des clients, après une prestation terminée.", "Reviews come from clients after a completed booking.")}</p>
        </div>
      </div>
    )
  }
  if (kind === "booking") {
    return (
      <div className="ka-hero" style={{ justifyContent: "center" }}>
        {[[CalendarCheck, tx("Décris ton projet", "Describe your project"), tx("Date, lieu, budget", "Date, place, budget")], [MessageCircle, tx("Le manager te répond", "The manager replies"), tx("Discussion dans l'app", "Chat in the app")], [BadgeCheck, tx("C'est confirmé", "It's confirmed"), tx("Suivi jusqu'à la prestation", "Tracked until the show")]].map(([Icon, a, b], i) => (
          <div key={a} className="ka-row" style={{ background: i === 2 ? "var(--ka-gold-bg)" : "var(--ka-surface-2)", border: `1px solid ${i === 2 ? "var(--ka-gold-line)" : "transparent"}`, borderRadius: 16, padding: 14 }}>
            <span className="ka-role-icon" style={{ width: 40, height: 40 }}><Icon size={20} /></span>
            <span style={{ display: "flex", flexDirection: "column", gap: 2 }}><span style={{ fontWeight: 600 }}>{a}</span><span className="ka-small">{b}</span></span>
          </div>
        ))}
      </div>
    )
  }
  if (kind === "requests") {
    return (
      <div className="ka-hero">
        <div className="ka-card gold" style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          <span className="ka-overline" style={{ fontSize: 11 }}>{tx("Nouvelle demande", "New request")}</span>
          <span style={{ fontWeight: 600 }}>{tx("Événement · Mariage", "Event · Wedding")}</span>
          <span className="ka-small">{tx("Samedi · Ouagadougou", "Saturday · Ouagadougou")}</span>
          <div className="ka-actions" style={{ marginTop: 6 }}><span className="ka-btn sm ghost" style={{ height: 36 }}>{tx("Refuser", "Decline")}</span><span className="ka-btn sm" style={{ height: 36 }}>{tx("Accepter", "Accept")}</span></div>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0,1fr))", gap: 8 }}>
          {["var(--ka-ph)", "var(--ka-ph-2)"].map((c) => <div key={c} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 6, padding: "10px 0", borderRadius: 14, background: "var(--ka-surface-2)" }}><span className="ka-avatar ring" style={{ width: 44, height: 44, background: c }} /><span className="ka-small">Talent</span></div>)}
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 6, borderRadius: 14, border: "1px dashed var(--ka-gold-line)", color: "var(--ka-gold)" }}><Plus size={20} /><span className="ka-small" style={{ color: "inherit" }}>{tx("Ajouter", "Add")}</span></div>
        </div>
        <div className="ka-row ka-push" style={{ background: "var(--ka-surface-2)", borderRadius: 14, padding: "12px 14px" }}><BadgeCheck size={18} className="ka-ic-gold" /><span className="ka-small ka-grow">{tx("Profil publié · visible par les clients", "Profile live · visible to clients")}</span></div>
      </div>
    )
  }
  if (kind === "profiles") {
    return (
      <div className="ka-hero" style={{ justifyContent: "center", gap: 14 }}>
        {[tx("Identité", "Identity"), tx("Profil et cachet", "Profile and fee"), tx("Portfolio", "Portfolio")].map((s, i) => (
          <div key={s} className="ka-row" style={{ background: "var(--ka-surface-2)", borderRadius: 16, padding: 14 }}>
            <span style={{ width: 32, height: 32, borderRadius: "50%", background: "var(--ka-gold)", color: "var(--ka-on-gold)", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700 }}>{i + 1}</span>
            <span style={{ fontWeight: 600 }}>{s}</span>
          </div>
        ))}
        <span className="ka-small" style={{ textAlign: "center" }}>{tx("Un profil complet en quelques minutes", "A full profile in minutes")}</span>
      </div>
    )
  }
  return (
    <div className="ka-hero" style={{ justifyContent: "center" }}>
      {[[MessageCircle, tx("Messagerie avec les clients", "Chat with clients")], [CalendarCheck, tx("Suivi de chaque prestation", "Track every booking")], [Users, tx("Ton équipe avec toi", "Your team with you")]].map(([Icon, a]) => (
        <div key={a} className="ka-row" style={{ background: "var(--ka-surface-2)", borderRadius: 16, padding: 14 }}><span className="ka-role-icon" style={{ width: 40, height: 40 }}><Icon size={20} /></span><span style={{ fontWeight: 600 }}>{a}</span></div>
      ))}
    </div>
  )
}

export default function Intro() {
  const { role: rawRole } = useParams()
  const role = rawRole === "manager" ? "manager" : "client"
  const { tx } = useTx()
  const navigate = useNavigate()
  const [index, setIndex] = useState(0)
  const railRef = useRef(null)

  useEffect(() => { try { localStorage.setItem(ROLE_KEY, role) } catch { /* rien */ } }, [role])

  const slides = role === "manager"
    ? [
        { kind: "requests", title: tx("Reçois les demandes de tes clients", "Get booking requests from clients"), text: tx("Chaque demande arrive avec la date, le lieu et le budget. Tu acceptes ou tu refuses.", "Each request comes with the date, place and budget. You accept or decline.") },
        { kind: "profiles", title: tx("Un profil pour chaque talent", "One profile per talent"), text: tx("Photos, vidéos, compétences et cachet en FCFA, en 3 étapes.", "Photos, videos, skills and fee in FCFA, in 3 steps.") },
        { kind: "tools", title: tx("Tout se passe sur ton téléphone", "It all happens on your phone"), text: tx("Messages des clients, notifications et suivi de chaque prestation.", "Client messages, notifications and tracking for every booking.") },
      ]
    : [
        { kind: "talents", title: tx("Trouve un talent pour ton événement", "Find talent for your event"), text: tx("Musique, humour, mode, traiteur, animation… Chaque profil est géré par un manager qui répond à tes demandes.", "Music, comedy, fashion, catering, hosting… Each profile is run by a manager who answers your requests.") },
        { kind: "portfolio", title: tx("Regarde leur travail avant de choisir", "See their work before you choose"), text: tx("Photos, vidéos, notes et avis d'autres clients sur chaque profil.", "Photos, videos, ratings and client reviews on every profile.") },
        { kind: "booking", title: tx("Envoie ta demande en 4 étapes", "Send a request in 4 steps"), text: tx("Type de projet, dates, lieu, budget. Le manager te répond dans l'app.", "Project type, dates, place, budget. The manager replies in the app.") },
      ]

  const last = index === slides.length - 1
  const goTo = (i) => {
    const el = railRef.current
    if (el) el.scrollTo({ left: i * el.clientWidth, behavior: "smooth" })
    setIndex(i)
  }
  const onScroll = () => {
    const el = railRef.current
    if (el) setIndex(Math.round(el.scrollLeft / el.clientWidth))
  }
  const register = `/register?role=${role}`

  return (
    <Screen flush>
      <div className="ka-between ka-pad" style={{ paddingTop: 8 }}>
        <span className="ka-logo">KORA</span>
        <Link to={register} className="ka-sub ka-skip">{tx("Passer", "Skip")}</Link>
      </div>
      <div ref={railRef} onScroll={onScroll} style={{ display: "flex", overflowX: "auto", scrollSnapType: "x mandatory", scrollbarWidth: "none", marginTop: 28 }}>
        {slides.map((s) => (
          <section key={s.kind} style={{ flex: "0 0 100%", scrollSnapAlign: "start", padding: "0 20px" }} aria-roledescription="slide">
            <Visual kind={s.kind} />
            <h1 className="ka-h1" style={{ fontSize: 28, marginTop: 28 }}>{s.title}</h1>
            <p className="ka-sub" style={{ fontSize: 15, marginTop: 12 }}>{s.text}</p>
          </section>
        ))}
      </div>
      <div className="ka-pad ka-push" style={{ paddingTop: 24 }}>
        <div className="ka-dots" style={{ marginBottom: 20 }} aria-label={`${index + 1} / ${slides.length}`}>
          {slides.map((s, i) => <span key={s.kind} className={i === index ? "on" : ""} />)}
        </div>
        {last ? (
          <>
            <button type="button" className="ka-btn block" onClick={() => navigate(register)}>{tx("Créer mon compte", "Create my account")}</button>
            <p className="ka-sub" style={{ textAlign: "center", marginTop: 16 }}><Link to="/login" className="ka-link">{tx("J'ai déjà un compte", "I already have an account")}</Link></p>
          </>
        ) : (
          <button type="button" className="ka-btn block" onClick={() => goTo(index + 1)}>{tx("Suivant", "Next")}</button>
        )}
      </div>
    </Screen>
  )
}
