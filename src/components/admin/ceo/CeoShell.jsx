import { useEffect, useRef, useState } from "react"
import { Link, Outlet, useLocation, useNavigate } from "react-router-dom"
import {
  AlertTriangle, BarChart3, Bell, BriefcaseBusiness, ChevronDown, ClipboardList, CreditCard, Crown, Home, Info,
  KeyRound, LayoutGrid, LogOut, Mail, Megaphone, Menu, Moon, ScrollText, Search, Settings, ShieldAlert, ShieldPlus, Star, Sun,
  TrendingUp, UserCheck, UserCog, Users, Wrench, X,
} from "lucide-react"

import { useAuth } from "@/lib/AuthContext.jsx"
import { useSecurityAlerts } from "@/hooks/queries/useSecurityAlerts.js"
import { useI18n } from "@/i18n/kora-i18n.jsx"
import { safeHttpsUrl, KMark } from "./parts.jsx"
import { talentName, useCeoBadges, useCeoLive, useCeoSearch } from "./useCeoData.js"
import "./ceo.css"

const HOME = "/lesid-01/ceo"
const view = (id) => `/lesid-01?view=${id}`

const NAV = [
  { id: "dashboard", label: "Tableau de bord", href: HOME, icon: Home },
  { id: "users", label: "Utilisateurs", icon: Users },
  { id: "managers", label: "Managers", icon: ShieldPlus },
  { id: "talents", label: "Talents", icon: Star },
  { id: "categories", label: "Catégories", icon: LayoutGrid },
  { id: "subscriptions", label: "Abonnements", icon: Crown },
  { id: "payments", label: "Paiements", icon: CreditCard },
  { id: "moderation", label: "Signalements", icon: AlertTriangle },
  { id: "security", label: "Sécurité", icon: ShieldAlert, badge: "security" },
  { id: "reviews", label: "Avis & Évaluations", icon: Star },
  { id: "messages", label: "Messages", icon: Mail, badge: "messages" },
  { id: "notifications", label: "Notifications", icon: Bell },
  { id: "settings", label: "Paramètres", icon: Settings },
  { id: "reports", label: "Rapports", icon: BarChart3 },
  { id: "maintenance", label: "Maintenance", icon: Wrench },
  { id: "about", label: "À propos", icon: Info },
]

const MORE = [
  { id: "clients", label: "Clients", icon: UserCheck },
  { id: "requests", label: "Demandes", icon: ClipboardList },
  { id: "projects", label: "Projets", icon: BriefcaseBusiness },
  { id: "audience", label: "Audience du site", icon: TrendingUp },
  { id: "announcements", label: "Annonces", icon: Megaphone },
  { id: "administrators", label: "Administrateurs", icon: UserCog },
  { id: "logs", label: "Journal d'audit", icon: ScrollText },
  { id: "securite", label: "Connexions admin", href: "/lesid-01/securite", icon: KeyRound },
]

// Icônes pleines du menu : « inner » garde le détail intérieur visible.
const INNER = new Set(["managers", "payments", "moderation", "security", "messages", "settings", "about"])
const OUTLINE = new Set(["reports", ...MORE.map((item) => item.id)])
const fillOf = (id) => (INNER.has(id) ? "inner" : OUTLINE.has(id) ? "none" : "all")

const THEME_KEY = "kora-ceo-theme"

function readTheme() {
  try { return window.localStorage.getItem(THEME_KEY) === "dark" ? "dark" : "light" } catch { return "light" }
}

/** L'espace CEO est clair par défaut, quel que soit le thème choisi pour le reste du site. */
function useCeoTheme() {
  const { isDark } = useI18n()
  const [theme, setTheme] = useState(readTheme)
  useEffect(() => {
    const root = document.documentElement
    root.classList.toggle("dark", theme === "dark")
    root.style.colorScheme = theme
    return () => {
      root.classList.toggle("dark", isDark)
      root.style.colorScheme = isDark ? "dark" : "light"
    }
  }, [theme, isDark])
  const toggle = () => setTheme((current) => {
    const next = current === "dark" ? "light" : "dark"
    try { window.localStorage.setItem(THEME_KEY, next) } catch { /* stockage indisponible */ }
    return next
  })
  return [theme, toggle]
}

function currentView(location) {
  if (location.pathname === "/lesid-01/securite") return "securite"
  if (location.pathname === "/lesid-01") return new URLSearchParams(location.search).get("view") || "dashboard"
  return "dashboard"
}

const ROLE_LABELS = { client: "Client", manager: "Manager", admin: "Administrateur", dan: "CEO" }

function GlobalSearch() {
  const navigate = useNavigate()
  const boxRef = useRef(null)
  const inputRef = useRef(null)
  const [value, setValue] = useState("")
  const [term, setTerm] = useState("")
  const [open, setOpen] = useState(false)
  const results = useCeoSearch(term)

  useEffect(() => {
    const timer = setTimeout(() => setTerm(value), 250)
    return () => clearTimeout(timer)
  }, [value])

  useEffect(() => {
    const onKey = (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault()
        inputRef.current?.focus()
        inputRef.current?.select()
      }
    }
    const onPointer = (event) => { if (!boxRef.current?.contains(event.target)) setOpen(false) }
    window.addEventListener("keydown", onKey)
    window.addEventListener("pointerdown", onPointer)
    return () => {
      window.removeEventListener("keydown", onKey)
      window.removeEventListener("pointerdown", onPointer)
    }
  }, [])

  const go = (href) => {
    setOpen(false)
    setValue("")
    inputRef.current?.blur()
    navigate(href)
  }
  const data = results.data
  const empty = data && !data.users.length && !data.talents.length
  const ready = value.trim().length >= 2 && value === term

  return (
    <form ref={boxRef} role="search" className="ceo-search"
      onKeyDown={(event) => { if (event.key === "Escape") { setOpen(false); inputRef.current?.blur() } }}
      onSubmit={(event) => { event.preventDefault(); if (value.trim()) go(`${view("users")}&q=${encodeURIComponent(value.trim())}`) }}>
      <Search aria-hidden="true" />
      <input ref={inputRef} type="search" value={value} onFocus={() => setOpen(true)}
        onChange={(event) => { setValue(event.target.value); setOpen(true) }}
        placeholder="Rechercher un utilisateur, un talent..." aria-label="Rechercher un utilisateur ou un talent" autoComplete="off" />
      <kbd>Ctrl + K</kbd>
      {open && value.trim().length >= 2 && (
        <div className="ceo-search-results">
          {!ready || results.isLoading ? <p role="status">Recherche…</p>
            : results.error ? <p role="alert">Recherche indisponible. Réessayez.</p>
              : empty ? <p role="status">Aucun résultat pour « {value.trim()} ».</p> : (
                <>
                  {data?.users.length > 0 && <h3>Utilisateurs</h3>}
                  {data?.users.map((user) => (
                    <button type="button" key={user.id} onClick={() => go(`${view("users")}&q=${encodeURIComponent(user.name || "")}`)}>
                      <Users aria-hidden="true" /><span>{user.name || "Compte sans nom"}</span><small>{ROLE_LABELS[user.role] || user.role}</small>
                    </button>
                  ))}
                  {data?.talents.length > 0 && <h3>Talents</h3>}
                  {data?.talents.map((talent) => (
                    <button type="button" key={talent.id} onClick={() => go(`${view("talents")}&q=${encodeURIComponent(talentName(talent))}`)}>
                      <Star aria-hidden="true" /><span>{talentName(talent)}</span><small>{talent.title}</small>
                    </button>
                  ))}
                </>
              )}
        </div>
      )}
    </form>
  )
}

export default function CeoShell({ user, onLogout }) {
  const location = useLocation()
  const navigate = useNavigate()
  const active = currentView(location)
  const [drawer, setDrawer] = useState(false)
  const [account, setAccount] = useState(false)
  const [more, setMore] = useState(() => MORE.some((item) => item.id === active))
  const [theme, toggleTheme] = useCeoTheme()
  const accountRef = useRef(null)
  const { user: authUser } = useAuth()
  const badges = useCeoBadges(authUser?.authId || authUser?.id)
  const security = useSecurityAlerts()
  const counts = { messages: badges.data?.messages, security: security.data?.alerts.filter((alert) => !alert.seenAt).length }
  useCeoLive()

  useEffect(() => { setDrawer(false); setAccount(false) }, [location.pathname, location.search])
  useEffect(() => { if (MORE.some((item) => item.id === active)) setMore(true) }, [active])

  useEffect(() => {
    if (!drawer && !account) return undefined
    const onKey = (event) => { if (event.key === "Escape") { setDrawer(false); setAccount(false) } }
    const onPointer = (event) => { if (!accountRef.current?.contains(event.target)) setAccount(false) }
    window.addEventListener("keydown", onKey)
    window.addEventListener("pointerdown", onPointer)
    return () => {
      window.removeEventListener("keydown", onKey)
      window.removeEventListener("pointerdown", onPointer)
    }
  }, [drawer, account])

  const avatar = safeHttpsUrl(user?.avatar)
  const unread = badges.data?.notifications || 0
  const maintenance = badges.data?.maintenance
  const status = maintenance == null ? ["unknown", badges.isLoading ? "Vérification…" : "État inconnu"] : maintenance ? ["warn", "Maintenance activée"] : ["ok", "Plateforme en ligne"]

  const renderLink = (item) => {
    const Icon = item.icon
    const count = item.badge ? counts[item.badge] || 0 : 0
    return (
      <Link key={item.id} to={item.href || view(item.id)} aria-current={active === item.id ? "page" : undefined}>
        <Icon aria-hidden="true" data-fill={fillOf(item.id)} /><span>{item.label}</span>
        {count > 0 && <b aria-label={item.badge === "security" ? `${count} à examiner` : `${count} non lus`}>{count > 99 ? "99+" : count}</b>}
      </Link>
    )
  }

  return (
    <div className="ceo" data-i18n-ignore data-theme={theme}>
      {drawer && <button type="button" className="ceo-backdrop" aria-label="Fermer le menu" onClick={() => setDrawer(false)} />}
      <aside className="ceo-side" data-open={drawer}>
        <Link to={HOME} className="ceo-brand" aria-label="KORA, tableau de bord CEO">
          <KMark /><span><strong>KORA</strong><small>CEO Panel</small></span>
        </Link>
        <button type="button" className="ceo-side-close" aria-label="Fermer le menu" onClick={() => setDrawer(false)}><X aria-hidden="true" /></button>
        <nav aria-label="Menu CEO">
          {NAV.map(renderLink)}
          <button type="button" className="ceo-more" aria-expanded={more} onClick={() => setMore((current) => !current)}>
            <Menu aria-hidden="true" /><span>Autres outils</span><ChevronDown aria-hidden="true" />
          </button>
          {more && MORE.map(renderLink)}
        </nav>
        <section className="ceo-business">
          <Crown aria-hidden="true" />
          <h2>KORA BUSINESS</h2>
          <p>Une plateforme<br />plus forte ensemble.</p>
          <Link to={view("subscriptions")} className="ceo-gold-btn">Voir plus <span aria-hidden="true">→</span></Link>
        </section>
      </aside>

      <div className="ceo-body">
        <header className="ceo-top">
          <button type="button" className="ceo-burger" aria-label="Ouvrir le menu" aria-expanded={drawer} onClick={() => setDrawer(true)}><Menu aria-hidden="true" /></button>
          <GlobalSearch />
          <Link to={view("maintenance")} className="ceo-online" data-state={status[0]}><i aria-hidden="true" />{status[1]}</Link>
          <Link to={view("notifications")} className="ceo-bell" aria-label={unread ? `Notifications, ${unread} non lues` : "Notifications"}>
            <Bell aria-hidden="true" />{unread > 0 && <b aria-hidden="true">{unread > 99 ? "99+" : unread}</b>}
          </Link>
          <div className="ceo-account" ref={accountRef}>
            <button type="button" aria-expanded={account} aria-label="Menu du compte" onClick={() => setAccount((current) => !current)}>
              {avatar ? <img src={avatar} alt="" referrerPolicy="no-referrer" /> : <span className="ceo-avatar">{user?.name?.charAt(0)?.toUpperCase() || "C"}</span>}
              <span><strong>CEO</strong><small>Super Administrateur</small></span>
              <ChevronDown aria-hidden="true" />
            </button>
            {account && (
              <div className="ceo-menu">
                <p>{user?.name || "Compte CEO"}</p>
                <button type="button" onClick={() => navigate(view("settings"))}><Settings aria-hidden="true" />Paramètres</button>
                <button type="button" onClick={() => navigate("/lesid-01/securite")}><KeyRound aria-hidden="true" />Connexions admin</button>
                <button type="button" onClick={toggleTheme}>{theme === "dark" ? <Sun aria-hidden="true" /> : <Moon aria-hidden="true" />}{theme === "dark" ? "Thème clair" : "Thème sombre"}</button>
                <button type="button" onClick={onLogout}><LogOut aria-hidden="true" />Déconnexion</button>
              </div>
            )}
          </div>
        </header>
        <main className={active === "dashboard" ? "ceo-main ceo-main-home" : "ceo-main"}><Outlet /></main>
      </div>
    </div>
  )
}
