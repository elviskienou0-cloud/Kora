import { useEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { Link, NavLink, useNavigate } from "react-router-dom"
import {
  ChevronLeft, X, Home, Compass, CalendarDays, MessageCircle, User,
  LayoutGrid, Users, Inbox,
} from "lucide-react"

import { useTx } from "./tx"

export function Screen({ children, tabs = false, flush = false, className = "" }) {
  return (
    <main className={`ka-screen${tabs ? " has-tabs" : ""}${flush ? " flush" : ""} ${className}`}>
      {children}
    </main>
  )
}

export function TopBar({ title, back = true, close = false, onBack, right = null, children }) {
  const navigate = useNavigate()
  const { tx } = useTx()
  const goBack = () => (onBack ? onBack() : navigate(-1))
  return (
    <div className="ka-topbar">
      {back && (
        <button type="button" className="ka-icon-btn bare" onClick={goBack} aria-label={close ? tx("Fermer", "Close") : tx("Retour", "Back")} style={{ marginLeft: -10 }}>
          {close ? <X size={22} /> : <ChevronLeft size={24} />}
        </button>
      )}
      {title ? <span className="ka-title ka-ellipsis">{title}</span> : <span className="ka-grow" />}
      {children}
      {right}
    </div>
  )
}

/** Teinte stable (0 à 5) tirée d'un texte, pour colorer avatars et pastilles. */
export function toneOf(text = "") {
  let h = 0
  for (const c of String(text)) h = (h * 31 + c.charCodeAt(0)) >>> 0
  return h % 6
}

export function Avatar({ src, name = "", size = 40, ring = false, online = false, square = false }) {
  const initials = String(name || "").trim().split(/\s+/).slice(0, 2).map((p) => p[0]?.toUpperCase()).join("") || "K"
  return (
    <span style={{ position: "relative", display: "inline-flex", flexShrink: 0 }}>
      <span data-tone={src ? undefined : toneOf(name)} className={`ka-avatar${ring ? " ring" : ""}`} style={{ width: size, height: size, borderRadius: square ? Math.round(size * 0.28) : "50%", fontSize: Math.max(12, size * 0.34) }}>
        {src ? <img src={src} alt="" loading="lazy" /> : initials}
      </span>
      {online && <span className="ka-online" aria-hidden="true" />}
    </span>
  )
}

const STATUS_STYLE = {
  pending: "new", open: "new", accepted: "ok", completed: "done", rejected: "no", cancelled: "done",
  published: "ok", suspended: "no", active: "ok", expired: "no", trialing: "wait", trial: "wait",
}
export function StatusPill({ status, label }) {
  const { tx } = useTx()
  const key = String(status || "").toLowerCase()
  const labels = {
    pending: tx("Nouvelle", "New"), open: tx("Nouvelle", "New"), accepted: tx("Acceptée", "Accepted"),
    completed: tx("Terminée", "Completed"), rejected: tx("Refusée", "Declined"), cancelled: tx("Annulée", "Cancelled"),
    published: tx("Publié", "Published"), suspended: tx("Suspendu", "Suspended"),
  }
  const kind = key === "pending" && label ? "wait" : STATUS_STYLE[key] || "done"
  return <span className={`ka-pill ${kind}`}>{label || labels[key] || status || "—"}</span>
}

export function Loading({ label }) {
  const { tx } = useTx()
  return (
    <div className="ka-center" role="status" aria-label={label || tx("Chargement", "Loading")}>
      <span className="ka-spinner" />
    </div>
  )
}

export function Skeletons({ count = 3, height = 76 }) {
  return (
    <div className="ka-stack" aria-hidden="true">
      {Array.from({ length: count }).map((_, i) => <div key={i} className="ka-skel" style={{ height }} />)}
    </div>
  )
}

export function Empty({ icon: Icon = Inbox, title, text, action = null }) {
  return (
    <div className="ka-empty">
      <span className="ka-empty-art" aria-hidden="true"><span><Icon size={30} /></span></span>
      {title && <b>{title}</b>}
      {text && <span style={{ fontSize: 14, lineHeight: 1.45 }}>{text}</span>}
      {action}
    </div>
  )
}

export function ErrorBlock({ error, onRetry }) {
  const { tx } = useTx()
  return (
    <div className="ka-empty">
      <b>{tx("Impossible de charger", "Could not load")}</b>
      <span style={{ fontSize: 14 }}>{error?.message || tx("Vérifie ta connexion et réessaie.", "Check your connection and try again.")}</span>
      {onRetry && <button type="button" className="ka-btn sm ghost" onClick={onRetry}>{tx("Réessayer", "Retry")}</button>}
    </div>
  )
}

export function Steps({ count, current }) {
  return (
    <div className="ka-steps" style={{ gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))` }} aria-hidden="true">
      {Array.from({ length: count }).map((_, i) => <span key={i} className={i < current ? "on" : ""} />)}
    </div>
  )
}

export function Field({ id, label, hint, error, children }) {
  return (
    <div className="ka-field">
      {label && <label htmlFor={id} className="ka-label">{label}</label>}
      {children}
      {hint && !error && <span className="ka-hint">{hint}</span>}
      {error && <span className="ka-error" role="alert">{error}</span>}
    </div>
  )
}

export function Switch({ checked, onChange, label }) {
  return <button type="button" role="switch" aria-checked={checked ? "true" : "false"} aria-label={label} className="ka-switch" onClick={() => onChange(!checked)} />
}

export function Sheet({ open, onClose, title, children }) {
  useEffect(() => {
    if (!open) return undefined
    const onKey = (e) => { if (e.key === "Escape") onClose?.() }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [open, onClose])
  if (!open) return null
  // Rendue à la racine de l'app : au-dessus de la barre flottante, jamais coincée dans l'écran animé.
  const host = typeof document !== "undefined" ? document.querySelector(".ka-app") || document.body : null
  const sheet = (
    <div className="ka-sheet-back" onClick={onClose}>
      <div className="ka-sheet" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="ka-sheet-grip" />
        {title && <h2 className="ka-h2" style={{ marginBottom: 14 }}>{title}</h2>}
        {children}
      </div>
    </div>
  )
  return host ? createPortal(sheet, host) : sheet
}

export function SectionHead({ title, to, label }) {
  const { tx } = useTx()
  return (
    <div className="ka-between" style={{ alignItems: "baseline" }}>
      <h2 className="ka-h2">{title}</h2>
      {to && <Link to={to} className="ka-link">{label || tx("Tout voir", "See all")}</Link>}
    </div>
  )
}

export function useOnline() {
  const [online, setOnline] = useState(() => (typeof navigator === "undefined" ? true : navigator.onLine !== false))
  useEffect(() => {
    const on = () => setOnline(true)
    const off = () => setOnline(false)
    window.addEventListener("online", on)
    window.addEventListener("offline", off)
    return () => { window.removeEventListener("online", on); window.removeEventListener("offline", off) }
  }, [])
  return online
}

export function OfflineBanner() {
  const online = useOnline()
  const { tx } = useTx()
  if (online) return null
  return <div className="ka-offline" role="status">{tx("Hors ligne — tu vois les dernières données chargées", "Offline — showing the last loaded data")}</div>
}

const CLIENT_TABS = [
  { to: "/home", icon: Home, fr: "Accueil", en: "Home" },
  { to: "/explorer", icon: Compass, fr: "Explorer", en: "Explore" },
  { to: "/reservations", icon: CalendarDays, fr: "Réservations", en: "Bookings" },
  { to: "/messages", icon: MessageCircle, fr: "Messages", en: "Messages", badge: "messages" },
  { to: "/profil", icon: User, fr: "Profil", en: "Profile" },
]
const MANAGER_TABS = [
  { to: "/manager/dashboard", icon: LayoutGrid, fr: "Tableau", en: "Home" },
  { to: "/manager/talents", icon: Users, fr: "Talents", en: "Talents" },
  { to: "/manager/requests", icon: Inbox, fr: "Demandes", en: "Requests", badge: "requests" },
  { to: "/messages", icon: MessageCircle, fr: "Messages", en: "Messages", badge: "messages" },
  { to: "/manager/profil", icon: User, fr: "Profil", en: "Profile" },
]

export function TabBar({ role, badges = {} }) {
  const { tx } = useTx()
  const tabs = role === "manager" ? MANAGER_TABS : CLIENT_TABS
  return (
    <nav className="ka-tabs" aria-label={tx("Navigation principale", "Main navigation")}>
      {tabs.map(({ to, icon: Icon, fr, en, badge }) => (
        <NavLink key={to} to={to} className={({ isActive }) => (isActive ? "on" : "")}>
          <Icon size={22} aria-hidden="true" />
          {tx(fr, en)}
          {badge && badges[badge] > 0 && <span className="ka-badge">{badges[badge] > 9 ? "9+" : badges[badge]}</span>}
        </NavLink>
      ))}
    </nav>
  )
}

/** Nombre qui monte de 0 à sa valeur à l'affichage. */
export function CountUp({ value, duration = 700, format = (n) => n }) {
  const target = Number(value || 0)
  const [shown, setShown] = useState(0)
  const from = useRef(0)
  useEffect(() => {
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
    if (reduce || !Number.isFinite(target)) { setShown(target); return undefined }
    const start = performance.now()
    const begin = from.current
    let raf = 0
    const tick = (now) => {
      const t = Math.min(1, (now - start) / duration)
      const eased = 1 - (1 - t) ** 3
      const v = begin + (target - begin) * eased
      setShown(Number.isInteger(target) ? Math.round(v) : v)
      if (t < 1) raf = requestAnimationFrame(tick)
      else from.current = target
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [target, duration])
  return <>{format(shown)}</>
}

/** Anneau de progression (0–100). */
export function Meter({ value, size = 44 }) {
  const r = (size - 6) / 2
  const c = 2 * Math.PI * r
  const v = Math.max(0, Math.min(100, Number(value || 0)))
  return (
    <span className="ka-meter" style={{ width: size, height: size }} aria-label={`${v} %`}>
      <svg width={size} height={size} aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--ka-track)" strokeWidth="5" />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--ka-gold)" strokeWidth="5" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c - (c * v) / 100} style={{ transition: "stroke-dashoffset .8s ease" }} />
      </svg>
      <b>{v}%</b>
    </span>
  )
}
