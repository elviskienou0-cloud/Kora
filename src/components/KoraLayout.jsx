import { usePresenceTracker } from "@/lib/presence"
import { useGlobalNotificationAlerts } from "@/hooks/useGlobalNotificationAlerts"
import { LanguageSwitcher, useI18n } from "@/i18n/kora-i18n.jsx"
import { useEffect, useRef, useState } from "react"
import {
  Outlet,
  NavLink,
  Link,
  useNavigate,
  useLocation,
} from "react-router-dom"
import { motion, AnimatePresence } from "framer-motion"
import {
  Home,
  Search,
  Heart,
  MessageCircle,
  Bell,
  Settings,
  Users,
  FileText,
  CreditCard,
  ShieldCheck,
  LayoutDashboard,
  X,
  LogOut,
  User,
  ChevronRight,
  ChevronDown,
  Crown,
  BriefcaseBusiness,
  UserCheck,
  ContactRound,
  ScrollText,
  ClipboardList,
  UserCog,
  WalletCards,
  Megaphone,
  BarChart3,
  LayoutGrid,
  KeyRound,
} from "lucide-react"
import { useAuth } from "@/lib/AuthContext.jsx"
import { supabase } from "@/lib/supabase"
import useIsMobile from "@/hooks/use-mobile.jsx"
import { cn } from "@/lib/utils.js"
import AnnouncementTicker from "@/components/AnnouncementTicker.jsx"
import ThemeToggle from "@/components/ThemeToggle.jsx"
import koraLogo from "@/assets/kora-logo.svg"
import "@/styles/superadmin-glass.css"

function getTabItems(role, language, managerPlanAccess) {
  const en = language === "en"
  const L = (fr, eng) => (en ? eng : fr)
  if (role === "client") {
    return [
      { label: L("Accueil", "Home"), href: "/home", icon: Home },
      { label: L("Découvrir", "Discover"), href: "/client/browse", icon: Search },
      { label: L("Demandes", "Requests"), href: "/client/requests", icon: FileText },
      { label: L("Messages", "Messages"), href: "/messages", icon: MessageCircle },
    ]
  }
  if (role === "manager") {
    return [
      { label: L("Tableau", "Overview"), href: "/manager/dashboard", icon: LayoutDashboard },
      { label: L("Talents", "Talents"), href: "/manager/talents", icon: Users },
      managerPlanAccess?.can_manage_requests === false
        ? { label: L("Formule", "Plan"), href: "/manager/subscription", icon: CreditCard }
        : { label: L("Demandes", "Requests"), href: "/manager/requests", icon: FileText },
      { label: L("Messages", "Messages"), href: "/messages", icon: MessageCircle },
    ]
  }
  if (role === "admin" || role === "superadmin") {
    return [
      { label: L("Accueil", "Home"), href: role === "superadmin" ? "/lesid-01/ceo" : "/lesid-01", icon: LayoutDashboard },
      { label: L("Comptes", "Users"), href: "/lesid-01?view=users", icon: Users },
      { label: L("Talents", "Talents"), href: "/lesid-01?view=talents", icon: ContactRound },
      { label: L("Paiements", "Payments"), href: "/lesid-01?view=payments", icon: WalletCards },
    ]
  }
  return []
}

function isTabActive(href, location) {
  const [path, query] = href.split("?")
  if (query) {
    const view = new URLSearchParams(query).get("view")
    return location.pathname === path && new URLSearchParams(location.search).get("view") === view
  }
  if (path === "/lesid-01" || path === "/lesid-01/ceo") {
    return location.pathname === path && !new URLSearchParams(location.search).get("view")
  }
  return location.pathname === path || location.pathname.startsWith(`${path}/`)
}

function getMenuItems(t) {
  return {
    client: [
      {
        label: t("navigation.home"),
        href: "/home",
        icon: Home,
      },
      {
        label: t("navigation.dashboard"),
        href: "/client/dashboard",
        icon: LayoutDashboard,
      },
      {
        label: t("navigation.discover"),
        href: "/client/browse",
        icon: Search,
      },
      {
        label: t("navigation.favorites"),
        href: "/client/favorites",
        icon: Heart,
      },
      {
        label: t("navigation.projects"),
        href: "/client/projects",
        icon: BriefcaseBusiness,
      },
      {
        label: t("navigation.requests"),
        href: "/client/requests",
        icon: FileText,
      },
      {
        label: t("navigation.messages"),
        href: "/messages",
        icon: MessageCircle,
      },
      {
        label: t("navigation.notifications"),
        href: "/client/notifications",
        icon: Bell,
      },
      {
        label: t("navigation.sharedWorkspaces"),
        href: "/manager/team",
        clientTeamOnly: true,
        icon: Users,
      },
    ],

    manager: [
      {
        label: t("navigation.dashboard"),
        href: "/manager/dashboard",
        icon: LayoutDashboard,
      },
      {
        label: t("navigation.talents"),
        href: "/manager/talents",
        icon: Users,
      },
      {
        label: t("navigation.requests"),
        href: "/manager/requests",
        feature: "can_manage_requests",
        icon: FileText,
      },
      {
        label: t("navigation.projects"),
        href: "/manager/projects",
        feature: "can_manage_projects",
        icon: BriefcaseBusiness,
      },
      {
        label: t("navigation.subscription"),
        href: "/manager/subscription",
        icon: CreditCard,
      },
      {
        label: t("navigation.messages"),
        href: "/messages",
        icon: MessageCircle,
      },
      {
        label: t("navigation.notifications"),
        href: "/manager/notifications",
        feature: "can_view_notifications",
        icon: Bell,
      },
      {
        label: t("manager.analyticsTitle"),
        href: "/manager/analytics",
        feature: "can_view_advanced_analytics",
        icon: LayoutDashboard,
      },
      {
        label: t("manager.teamTitle"),
        href: "/manager/team",
        feature: "can_manage_team",
        icon: Users,
      },
      {
        label: t("navigation.settings"),
        href: "/manager/settings",
        icon: Settings,
      },
    ],

    superadmin: [
      {
        label: "Dashboard CEO",
        href: "/lesid-01/ceo",
        icon: Crown,
      },
      {
        label: "Administrateurs",
        href: "/lesid-01?view=administrators",
        icon: UserCog,
      },
      {
        label: "Utilisateurs",
        href: "/lesid-01?view=users",
        icon: Users,
      },
      {
        label: "Managers",
        href: "/lesid-01?view=managers",
        icon: UserCheck,
      },
      {
        label: "Clients",
        href: "/lesid-01?view=clients",
        icon: Users,
      },
      {
        label: "Talents",
        href: "/lesid-01?view=talents",
        icon: ContactRound,
      },
      {
        label: "Demandes",
        href: "/lesid-01?view=requests",
        icon: ClipboardList,
      },
      {
        label: "Messages",
        href: "/lesid-01?view=messages",
        icon: MessageCircle,
      },
      {
        label: "Projets",
        href: "/lesid-01?view=projects",
        icon: BriefcaseBusiness,
      },
      {
        label: "Paiements",
        href: "/lesid-01?view=payments",
        icon: WalletCards,
      },
      {
        label: "Abonnements",
        href: "/lesid-01?view=subscriptions",
        icon: CreditCard,
      },
      {
        label: "Annonces",
        href: "/lesid-01?view=announcements",
        icon: Megaphone,
      },
      {
        label: "Modération",
        href: "/lesid-01?view=moderation",
        icon: ShieldCheck,
      },
      {
        label: "Logs",
        href: "/lesid-01?view=logs",
        icon: ScrollText,
      },
      {
        label: "Paramètres",
        href: "/lesid-01?view=settings",
        icon: Settings,
      },
    ],

    admin: [
      {
        label: "Vue d’ensemble",
        href: "/lesid-01",
        icon: LayoutDashboard,
        view: "dashboard",
        section: "Pilotage",
      },
      {
        label: "Audience",
        href: "/lesid-01?view=audience",
        icon: BarChart3,
        view: "audience",
        section: "Pilotage",
      },
      {
        label: "Utilisateurs",
        href: "/lesid-01?view=users",
        icon: Users,
        view: "users",
        section: "Gestion",
      },
      {
        label: "Managers",
        href: "/lesid-01?view=managers",
        icon: UserCog,
        view: "managers",
        section: "Gestion",
      },
      {
        label: "Clients",
        href: "/lesid-01?view=clients",
        icon: UserCheck,
        view: "clients",
        section: "Gestion",
      },
      {
        label: "Talents",
        href: "/lesid-01?view=talents",
        icon: ContactRound,
        view: "talents",
        section: "Gestion",
      },
      {
        label: "Projets",
        href: "/lesid-01?view=projects",
        icon: BriefcaseBusiness,
        view: "projects",
        section: "Gestion",
      },
      {
        label: "Demandes",
        href: "/lesid-01?view=requests",
        icon: ClipboardList,
        view: "requests",
        section: "Gestion",
      },
      {
        label: "Messages",
        href: "/lesid-01?view=messages",
        icon: MessageCircle,
        view: "messages",
        section: "Gestion",
      },
      {
        label: "Paiements",
        href: "/lesid-01?view=payments",
        icon: WalletCards,
        view: "payments",
        section: "Finances",
      },
      {
        label: "Abonnements",
        href: "/lesid-01?view=subscriptions",
        icon: CreditCard,
        view: "subscriptions",
        section: "Finances",
      },
      {
        label: "Modération",
        href: "/lesid-01?view=moderation",
        icon: ShieldCheck,
        view: "moderation",
        section: "Administration",
      },
      {
        label: "Annonces",
        href: "/lesid-01?view=announcements",
        icon: Megaphone,
        view: "announcements",
        section: "Administration",
      },
      {
        label: "Journaux",
        href: "/lesid-01?view=logs",
        icon: ScrollText,
        view: "logs",
        section: "Administration",
      },
      {
        label: "Paramètres",
        href: "/lesid-01?view=settings",
        icon: Settings,
        view: "settings",
        section: "Administration",
      },
      {
        label: "Administrateurs",
        href: "/lesid-01?view=administrators",
        icon: UserCog,
        view: "administrators",
        section: "Administration",
        superAdminOnly: true,
      },
      {
        label: "Sécurité du compte",
        href: "/lesid-01/securite",
        icon: KeyRound,
        view: "securite",
        section: "Administration",
      },
    ],
  }
}


const SUPERADMIN_NAV_GROUPS = [
  { label: "Pilotage", icon: LayoutDashboard, items: [
    { label: "Vue d’ensemble", href: "/lesid-01/ceo", icon: LayoutDashboard, view: "dashboard" },
    { label: "Analytics et audience", href: "/lesid-01?view=audience", icon: BarChart3, view: "audience" },
  ]},
  { label: "Gestion", icon: Users, items: [
    { label: "Utilisateurs", href: "/lesid-01?view=users", icon: Users, view: "users" },
    { label: "Talents", href: "/lesid-01?view=talents", icon: ContactRound, view: "talents" },
    { label: "Projets", href: "/lesid-01?view=projects", icon: BriefcaseBusiness, view: "projects" },
    { label: "Demandes", href: "/lesid-01?view=requests", icon: ClipboardList, view: "requests" },
  ]},
  { label: "Support et modération", icon: ShieldCheck, items: [
    { label: "Messages", href: "/lesid-01?view=messages", icon: MessageCircle, view: "messages" },
    { label: "Signalements", href: "/lesid-01?view=moderation", icon: ShieldCheck, view: "moderation" },
  ]},
  { label: "Finances", icon: WalletCards, items: [
    { label: "Paiements", href: "/lesid-01?view=payments", icon: WalletCards, view: "payments" },
    { label: "Abonnements", href: "/lesid-01?view=subscriptions", icon: CreditCard, view: "subscriptions" },
  ]},
  { label: "Administration", icon: UserCog, items: [
    { label: "Administrateurs", href: "/lesid-01?view=administrators", icon: UserCog, view: "administrators" },
    { label: "Annonces", href: "/lesid-01?view=announcements", icon: Megaphone, view: "announcements" },
    { label: "Paramètres globaux", href: "/lesid-01?view=settings", icon: Settings, view: "settings" },
    { label: "Sécurité du compte", href: "/lesid-01/securite", icon: KeyRound, view: "securite" },
  ]},
  { label: "Système", icon: ScrollText, items: [
    { label: "Journaux et audit", href: "/lesid-01?view=logs", icon: ScrollText, view: "logs" },
  ]},
]

function getRoleLabels(t) {
  return {
    client: {
      label: t("account.client"),
      badge: "bg-emerald-500",
    },
    manager: {
      label: t("account.manager"),
      badge: "bg-gold",
    },
    talent: {
      label: t("account.talent"),
      badge: "bg-purple-500",
    },
    admin: {
      label: t("account.admin"),
      badge: "bg-red-500",
    },
    superadmin: {
      label: "SuperAdmin / CEO",
      badge: "bg-gold",
    },
  }
}

export default function KoraLayout() {
  const { user, logout } = useAuth()
  useGlobalNotificationAlerts(user?.authId)
  usePresenceTracker(user?.authId)
  const navigate = useNavigate()
  const location = useLocation()
  const isMobile = useIsMobile()
  const { t, language } = useI18n()

  const menuItems = getMenuItems(t)
  const roleLabels = getRoleLabels(t)

  const [sidebarOpen, setSidebarOpen] = useState(false)
  const drawerTouchStartX = useRef(null)
  const [menuOpen, setMenuOpen] = useState(false)
  const [adminTopbarMenuOpen, setAdminTopbarMenuOpen] = useState(false)
  const [adminAccess, setAdminAccess] = useState(null)
  const [managerPlanAccess, setManagerPlanAccess] = useState(null)
  const [maintenanceEnabled, setMaintenanceEnabled] = useState(null)

  const role = user?.role

  // Menu mobile : se ferme au changement de page, avec Échap,
  // et bloque le défilement de la page derrière lui.
  useEffect(() => {
    setSidebarOpen(false)
  }, [location.pathname, location.search])

  useEffect(() => {
    if (!sidebarOpen) return undefined
    const onKey = (event) => { if (event.key === "Escape") setSidebarOpen(false) }
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = "hidden"
    window.addEventListener("keydown", onKey)
    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener("keydown", onKey)
    }
  }, [sidebarOpen])

  useEffect(() => {
    if (!isMobile) setSidebarOpen(false)
  }, [isMobile])

  // ==========================================================
  // CHARGEMENT DES DROITS ADMIN
  // ==========================================================

  useEffect(() => {
    let mounted = true

    if (role === "admin") {
      supabase.rpc("get_my_admin_access").then(({ data, error }) => {
        if (!mounted) return

        if (error) {
          console.error(
            "[KORA] Erreur récupération des droits admin :",
            error
          )
          setAdminAccess(null)
          return
        }

        if (data) {
          setAdminAccess(data)
        }
      })
    } else {
      setAdminAccess(null)
    }

    return () => {
      mounted = false
    }
  }, [role])

  useEffect(() => {
    let mounted = true

    if (role !== "superadmin") {
      setMaintenanceEnabled(null)
      return () => { mounted = false }
    }

    const loadMaintenanceStatus = async () => {
      const { data, error } = await supabase.rpc("get_kora_settings")
      if (!mounted) return
      if (error) {
        setMaintenanceEnabled(null)
        return
      }
      const setting = (data || []).find((item) => item.key === "maintenance_mode")
      setMaintenanceEnabled(setting?.value === true || setting?.value === "true")
    }

    void loadMaintenanceStatus()
    const intervalId = window.setInterval(loadMaintenanceStatus, 10000)

    return () => {
      mounted = false
      window.clearInterval(intervalId)
    }
  }, [role, location.pathname, location.search])

  useEffect(() => {
    let mounted = true

    if (role !== "manager" || !user?.authId) {
      setManagerPlanAccess(null)
      return () => { mounted = false }
    }

    setManagerPlanAccess(null)
    supabase.rpc("get_my_manager_plan_access").then(({ data, error }) => {
      if (!mounted) return
      if (error) {
        console.error("[KORA] Erreur récupération des droits d'abonnement :", error)
        setManagerPlanAccess(null)
        return
      }
      setManagerPlanAccess(data || {})
    })

    return () => { mounted = false }
  }, [role, user?.authId])

  // Un client ne voit « Espaces partagés » que s'il a été invité dans
  // l'équipe Business d'un manager (invitation reçue ou accès actif).
  const [clientHasTeamAccess, setClientHasTeamAccess] = useState(false)

  useEffect(() => {
    let mounted = true
    if (role !== "client" || !user?.authId) {
      setClientHasTeamAccess(false)
      return () => { mounted = false }
    }
    supabase.rpc("get_my_manager_team_context").then(({ data, error }) => {
      if (!mounted) return
      if (error) {
        setClientHasTeamAccess(false)
        return
      }
      const workspaces = Array.isArray(data?.workspaces) ? data.workspaces : []
      const incoming = Array.isArray(data?.incoming_invitations) ? data.incoming_invitations : []
      setClientHasTeamAccess(workspaces.length > 0 || incoming.length > 0)
    })
    return () => { mounted = false }
  }, [role, user?.authId])

  // ==========================================================
  // PERMISSIONS ADMIN
  // ==========================================================

  const permissionMap = {
    audience: "analytics.read",
    users: "users.read",
    managers: "managers.read",
    clients: "users.read",
    talents: "talents.read",
    requests: "requests.read",
    projects: "projects.read",
    messages: "messages.read",
    payments: "payments.read",
    subscriptions: "subscriptions.read",
    announcements: "announcements.write",
    moderation: "moderation.read",
    logs: "logs.read",
    settings: "settings.read",
  }

  const tabItems = getTabItems(role, language, managerPlanAccess)
  const rawMenu = menuItems[role] || menuItems.client
  const roleMenu = role === "manager"
    ? rawMenu.filter((item) => !item.feature || managerPlanAccess?.[item.feature] === true)
    : rawMenu.filter((item) => !item.clientTeamOnly || clientHasTeamAccess)

  const menu =
    role === "admin" &&
    adminAccess?.access_level === "associate"
      ? roleMenu.filter(
          (item) =>
            !item.superAdminOnly &&
            (
              item.view === "dashboard" ||
              Boolean(
                adminAccess?.permissions?.["*"] ||
                adminAccess?.permissions?.[permissionMap[item.view]]
              )
            )
        )
      : roleMenu.filter(
          (item) =>
            !item.superAdminOnly ||
            adminAccess?.access_level !== "associate"
        )

  const roleInfo = roleLabels[role] || roleLabels.client

  const homeHref =
    role === "superadmin"
      ? "/lesid-01/ceo"
      : role === "admin"
        ? "/lesid-01"
        : role === "manager"
          ? "/manager/dashboard"
          : "/home"

  // ==========================================================
  // LOGOUT
  // ==========================================================

  const handleLogout = async () => {
    try {
      await logout()
    } finally {
      navigate("/")
    }
  }

  // ==========================================================
  // SIDEBAR
  // ==========================================================

  const renderSidebarContent = () => (
    <aside className="kora-workspace-sidebar-content flex flex-col h-full">
      <div className="p-5 border-b border-sidebar-border">
        <Link to={homeHref} className="flex items-center gap-2.5 group">
          {role === "admin" || role === "superadmin" ? (
            <>
              <img src={koraLogo} alt="Logo KORA" className="h-12 w-12 shrink-0 rounded-lg object-contain" />
              <span className="min-w-0">
                <span className="block text-[25px] font-black leading-none tracking-tight text-[#e5ad25]">KORA</span>
                <span className="mt-1 block text-[9px] font-bold tracking-[0.13em] text-white/75">{role === "superadmin" ? "SUPERADMIN" : "Talent · Opportunité · Réussite"}</span>
              </span>
            </>
          ) : (
            <>
              <div className="w-10 h-10 rounded-xl overflow-hidden shadow-sm ring-1 ring-border group-hover:ring-gold/40 transition-all">
                <img src={koraLogo} alt="KORA" className="w-full h-full object-cover" />
              </div>
              <span className="text-xl font-bold font-display tracking-tight text-foreground">KORA</span>
            </>
          )}
        </Link>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4">
        {role === "superadmin" ? (
          <div className="space-y-4">
            {SUPERADMIN_NAV_GROUPS.map((group) => (
              <section key={group.label} className="space-y-1">
                <p className="px-3 pb-1 pt-2 text-[11px] font-bold uppercase tracking-[0.13em] text-white/55">{group.label}</p>
                {group.items.map((item) => {
                  const ItemIcon = item.icon
                  const active = item.view === "securite"
                    ? location.pathname === "/lesid-01/securite"
                    : item.view === "dashboard"
                    ? location.pathname === "/lesid-01/ceo" || (location.pathname === "/lesid-01" && !location.search)
                    : location.pathname === "/lesid-01" && new URLSearchParams(location.search).get("view") === item.view
                  return (
                    <Link
                      key={item.view}
                      to={item.href}
                      aria-current={active ? "page" : undefined}
                      onClick={() => isMobile && setSidebarOpen(false)}
                      className={cn(
                        "group flex min-h-10 items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                        active ? "kora-superadmin-active-nav" : "text-white/85 hover:bg-white/10 hover:text-white"
                      )}
                    >
                      <ItemIcon className="h-[18px] w-[18px] shrink-0 text-current" />
                      <span>{item.label}</span>
                    </Link>
                  )
                })}
              </section>
            ))}
          </div>
        ) : role === "admin" ? (
          <div className="space-y-4">
            {["Pilotage", "Gestion", "Finances", "Administration"].map((section) => {
              const sectionItems = menu.filter((item) => item.section === section)
              if (!sectionItems.length) return null
              return <section key={section} className="space-y-1">
                <p className="px-3 pb-1 pt-2 text-[11px] font-bold uppercase tracking-[0.13em] text-white/55">{section}</p>
                {sectionItems.map((item) => {
                  const active = item.view === "securite"
                    ? location.pathname === "/lesid-01/securite"
                    : location.pathname === "/lesid-01" && (new URLSearchParams(location.search).get("view") || "dashboard") === item.view
                  return <Link key={item.href} to={item.href} aria-current={active ? "page" : undefined} onClick={() => isMobile && setSidebarOpen(false)} className={cn(
                    "group flex min-h-10 items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                    active ? "kora-admin-active-nav" : "text-white/85 hover:bg-white/10 hover:text-white"
                  )}>
                    <item.icon className="h-[18px] w-[18px] shrink-0 text-current" />
                    <span>{item.label}</span>
                  </Link>
                })}
              </section>
            })}
          </div>
        ) : (
          <ul className="space-y-1">
            {menu.map((item) => (
              <li key={item.href}>
                <NavLink to={item.href} end onClick={() => isMobile && setSidebarOpen(false)} className={({ isActive }) => cn(
                  "group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-200",
                  isActive ? "bg-sidebar-accent text-sidebar-foreground shadow-sm" : "text-sidebar-foreground/70 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground"
                )}>
                  <item.icon className="h-5 w-5 text-sidebar-foreground/70 transition-colors group-hover:text-gold" />
                  <span>{item.label}</span>
                  <ChevronRight className="ml-auto h-4 w-4 -translate-x-2 text-gold opacity-0 transition-all duration-200 group-hover:translate-x-0 group-hover:opacity-100" />
                </NavLink>
              </li>
            ))}
          </ul>
        )}
      </nav>

      {role === "manager" && managerPlanAccess?.plan_id !== "BUSINESS" && (
        <div className="p-3 border-t border-sidebar-border">
          <div className="mb-3 rounded-2xl border border-gold/20 bg-[radial-gradient(12rem_8rem_at_100%_0%,rgba(245,197,66,.18),transparent_70%)] p-3">
            <div className="flex items-center gap-2 mb-1">
              <Crown className="h-4 w-4 text-gold" />

              <span className="text-xs font-semibold">
                {t("premium.title")}
              </span>
            </div>

            <p className="text-[11px] text-muted-foreground mb-2">
              {t("premium.description")}
            </p>

            <Link to="/manager/subscription" onClick={() => isMobile && setSidebarOpen(false)} className="block w-full rounded-full gold-gradient py-2 text-center text-xs font-extrabold text-[#17140f] transition-opacity hover:opacity-90">
              {t("premium.button")}
            </Link>
          </div>
        </div>
      )}

      {role === "superadmin" && (
        <div className="kora-superadmin-maintenance-widget">
          <div className="text-[14px] font-extrabold">Mode maintenance</div>
          <div className="mt-1 text-[11px] font-medium">
            {maintenanceEnabled === null
              ? "Statut indisponible"
              : maintenanceEnabled
                ? "Actuellement activé"
                : "Actuellement désactivé"}
          </div>
          <button type="button" onClick={() => navigate("/lesid-01?view=settings")}>
            Configurer
          </button>
        </div>
      )}

      <div className="p-3 border-t border-sidebar-border">
        <button
          type="button"
          aria-expanded={menuOpen}
          aria-label={role === "admin" || role === "superadmin" ? "Menu KORA Admin" : "Menu du compte"}
          className={cn(
            "flex w-full items-center gap-3 px-3 py-2 rounded-xl text-left transition-colors",
            role === "admin" || role === "superadmin"
              ? "border border-[#383838] bg-[#111] hover:bg-[#1d1d1d]"
              : "hover:bg-sidebar-accent/50"
          )}
          onClick={() => setMenuOpen(!menuOpen)}
        >
          {role === "admin" || role === "superadmin" ? (
            <>
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#090909] text-[#e5ad25]">
                <Crown className="h-6 w-6" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-xs font-semibold text-white">KORA Admin</span>
                <span className="mt-0.5 block truncate text-[10px] text-white/65">Super administrateur</span>
              </span>
              <span className="flex h-2.5 w-2.5 shrink-0 rounded-full bg-emerald-500 ring-2 ring-[#111]" aria-label="En ligne" />
              <ChevronDown className={cn("h-4 w-4 shrink-0 text-white/60 transition-transform", menuOpen && "rotate-180")} />
            </>
          ) : (
            <>
              <span className="relative shrink-0">
                <span className="flex h-9 w-9 items-center justify-center rounded-full gold-gradient text-sm font-semibold text-white">
                  {user?.name?.charAt(0)?.toUpperCase() || "U"}
                </span>
                <span className={cn("absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 rounded-full border-2 border-sidebar-background", roleInfo.badge)} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium">{user?.name || t("account.name")}</span>
                <span className="block truncate text-xs text-muted-foreground">{roleInfo.label}</span>
              </span>
              <ChevronDown className={cn("h-4 w-4 shrink-0 text-muted-foreground transition-transform", menuOpen && "rotate-180")} />
            </>
          )}
        </button>

        <AnimatePresence>
          {menuOpen && (
            <motion.ul
              initial={{
                opacity: 0,
                height: 0,
              }}
              animate={{
                opacity: 1,
                height: "auto",
              }}
              exit={{
                opacity: 0,
                height: 0,
              }}
              className="overflow-hidden mt-2 space-y-0.5"
            >
              <li>
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false)

                    if (role === "client") {
                      navigate("/client/profile")
                    } else if (role === "manager") {
                      navigate("/manager/settings")
                    } else if (
                      role === "admin" ||
                      role === "superadmin"
                    ) {
                      navigate("/lesid-01?view=settings")
                    } else {
                      navigate("/home")
                    }
                  }}
                  className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-sidebar-foreground/70 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground transition-colors"
                >
                  <User className="h-4 w-4" />

                  <span>
                    {t("account.profile")}
                  </span>
                </button>
              </li>

              <li>
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false)

                    if (role === "client") {
                      navigate("/client/settings")
                    } else if (role === "manager") {
                      navigate("/manager/settings")
                    } else if (
                      role === "admin" ||
                      role === "superadmin"
                    ) {
                      navigate("/lesid-01?view=settings")
                    } else {
                      navigate("/home")
                    }
                  }}
                  className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-sidebar-foreground/70 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground transition-colors"
                >
                  <Settings className="h-4 w-4" />

                  <span>
                    {t("navigation.settings")}
                  </span>
                </button>
              </li>

              <li>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-destructive hover:bg-destructive/10 transition-colors"
                >
                  <LogOut className="h-4 w-4" />

                  <span>
                    {t("account.logout")}
                  </span>
                </button>
              </li>
            </motion.ul>
          )}
        </AnimatePresence>
      </div>
    </aside>
  )

  // ==========================================================
  // RENDER
  // ==========================================================

  return (
    <div className={cn("kora-workspace min-h-screen flex", role === "superadmin" ? "kora-superadmin-glass" : "bg-background")}
      data-kora-role={role || "client"}>
      {!isMobile && (
        <div className="kora-workspace-sidebar w-64 shrink-0 h-screen sticky top-0 text-sidebar-foreground">
          {renderSidebarContent()}
        </div>
      )}

      {isMobile && (
        <>
          <button
            type="button"
            aria-label="Fermer le menu"
            aria-hidden={!sidebarOpen}
            tabIndex={-1}
            onClick={() => setSidebarOpen(false)}
            className={cn(
              "fixed inset-0 z-40 cursor-pointer bg-black/50 backdrop-blur-sm transition-opacity duration-200",
              sidebarOpen ? "opacity-100" : "pointer-events-none opacity-0"
            )}
            style={{ touchAction: "manipulation" }}
          />

          <aside
            aria-hidden={!sidebarOpen}
            inert={!sidebarOpen ? "" : undefined}
            onTouchStart={(event) => {
              drawerTouchStartX.current = event.touches[0]?.clientX ?? null
            }}
            onTouchEnd={(event) => {
              const startX = drawerTouchStartX.current
              const endX = event.changedTouches[0]?.clientX
              drawerTouchStartX.current = null
              if (startX != null && endX != null && startX - endX > 60) setSidebarOpen(false)
            }}
            className={cn(
              "kora-workspace-mobile-drawer fixed inset-y-0 left-0 z-50 w-72 max-w-[85vw] overflow-y-auto bg-sidebar border-r border-sidebar-border transition-transform duration-300 ease-out motion-reduce:transition-none",
              sidebarOpen ? "translate-x-0" : "pointer-events-none -translate-x-[105%]"
            )}
          >
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              className="absolute top-3 right-3 z-10 flex h-11 w-11 items-center justify-center rounded-full hover:bg-sidebar-accent/50 transition-colors"
              style={{ touchAction: "manipulation" }}
              aria-label="Fermer le menu"
            >
              <X className="h-5 w-5" />
            </button>

            {renderSidebarContent()}
          </aside>
        </>
      )}

      <div className="flex-1 flex flex-col min-w-0">
        <header className="kora-workspace-topbar sticky top-0 z-30 border-b border-border bg-background/80 backdrop-blur-xl">
          {role === "admin" || role === "superadmin" ? (
            <div className="kora-workspace-topbar-inner kora-admin-topbar-inner">
              <div className="kora-admin-breadcrumb">
                <Link to={homeHref} aria-label="Administration, accueil" className="rounded-lg p-2 text-[#17191f] hover:bg-black/5">
                  <Home className="h-[18px] w-[18px]" />
                </Link>
                <span className="text-sm text-[#737780]">Administration</span>
                <span className="text-[#b7b9be]">/</span>
                <strong className="truncate text-sm font-semibold text-[#17191f]">{({
                  dashboard: "Vue d’ensemble", audience: "Audience", users: "Utilisateurs", managers: "Managers",
                  clients: "Clients", talents: "Talents", projects: "Projets", requests: "Demandes", messages: "Messages",
                  payments: "Paiements", subscriptions: "Abonnements", moderation: "Modération", announcements: "Annonces",
                  logs: "Journaux", settings: "Paramètres", administrators: "Administrateurs",
                })[new URLSearchParams(location.search).get("view") || "dashboard"] || "Vue d’ensemble"}</strong>
              </div>
              <form className="kora-admin-search" onSubmit={(event) => {
                event.preventDefault()
                const query = new FormData(event.currentTarget).get("q")?.toString().trim() || ""
                navigate(`/lesid-01?view=users${query ? `&q=${encodeURIComponent(query)}` : ""}`)
              }}>
                <Search className="h-[18px] w-[18px] shrink-0 text-[#172b75]" />
                <input name="q" type="search" placeholder="Rechercher..." aria-label="Rechercher dans l’administration" />
              </form>
              <div className="kora-admin-topbar-actions">
                <ThemeToggle />
                <LanguageSwitcher compact />
                <button type="button" onClick={() => navigate("/lesid-01?view=announcements")} className="kora-admin-notification" aria-label="Ouvrir les annonces et notifications">
                  <Bell className="h-5 w-5" />
                </button>
                <div className="relative">
                  <button type="button" onClick={() => setAdminTopbarMenuOpen((open) => !open)} aria-expanded={adminTopbarMenuOpen} className="kora-admin-account-trigger">
                    <span className="kora-admin-avatar">{user?.name?.charAt(0)?.toUpperCase() || "A"}</span>
                    <span>{role === "superadmin" ? "SuperAdmin" : "Admin"}</span>
                    <ChevronDown className="h-4 w-4" />
                  </button>
                  {adminTopbarMenuOpen && (
                    <div className="kora-admin-account-menu">
                      <button type="button" onClick={() => { setAdminTopbarMenuOpen(false); navigate("/lesid-01?view=settings") }}>
                        <User className="h-4 w-4" /> Profil administrateur
                      </button>
                      <button type="button" onClick={() => { setAdminTopbarMenuOpen(false); handleLogout() }}>
                        <LogOut className="h-4 w-4" /> Déconnexion
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="kora-workspace-topbar-inner h-16 px-4 sm:px-6 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <Link to={homeHref} className="flex shrink-0 items-center gap-2 md:hidden" aria-label="KORA, accueil">
                  <img src={koraLogo} alt="" className="h-8 w-8 rounded-[10px] object-cover ring-1 ring-gold/30" />
                  <span className="font-display text-[17px] font-extrabold tracking-tight">KORA</span>
                </Link>
                <div className="hidden md:block text-xs font-extrabold uppercase tracking-[0.18em] text-gold-dark shrink-0">KORA</div>
                <AnnouncementTicker />
              </div>
              <div className="flex items-center gap-2">
                <LanguageSwitcher compact />
                <ThemeToggle />
                <div className="h-8 w-px bg-border mx-1" />
                <div className="text-right hidden sm:block">
                  <p className="text-sm font-semibold leading-none">{user?.name || t("account.name")}</p>
                  <p className="text-[11px] text-gold-dark mt-1">{roleInfo.label}</p>
                </div>
              </div>
            </div>
          )}
        </header>

        <main className="kora-main flex-1 p-3 pt-4 sm:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>

      {isMobile && tabItems.length > 0 && (
        <nav className="kora-tabbar" aria-label="Navigation principale">
          {tabItems.map((item) => {
            const Icon = item.icon
            const active = isTabActive(item.href, location)
            return (
              <Link key={item.href} to={item.href} aria-current={active ? "page" : undefined}>
                <Icon aria-hidden="true" />
                <span className="max-w-full truncate px-1">{item.label}</span>
              </Link>
            )
          })}
          <button type="button" onClick={() => setSidebarOpen(true)} aria-expanded={sidebarOpen} aria-label="Plus de pages">
            <LayoutGrid aria-hidden="true" />
            <span>{language === "en" ? "More" : "Plus"}</span>
          </button>
        </nav>
      )}
    </div>
  )
}