import { lazy, Suspense, useEffect } from "react"
import { Navigate, Outlet, Route, Routes, useLocation } from "react-router-dom"
import { Toaster } from "sonner"

import "@fontsource/inter/latin-400.css"
import "@fontsource/inter/latin-500.css"
import "@fontsource/inter/latin-600.css"
import "@fontsource/inter/latin-700.css"
import "@fontsource/sora/latin-600.css"
import "@fontsource/sora/latin-700.css"
import "./app.css"
import NativeBridge from "@/components/NativeBridge.jsx"
import ScrollToTop from "@/components/ScrollToTop.jsx"
import MaintenanceGate from "@/components/MaintenanceGate.jsx"
import ManagerFeatureGate from "@/components/ManagerFeatureGate.jsx"
import { useAuth } from "@/lib/AuthContext"
import { useTheme } from "@/lib/ThemeContext"
import { setReturnTo } from "@/lib/authReturnTo"
import { usePresenceTracker } from "@/lib/presence"
import { useGlobalNotificationAlerts } from "@/hooks/useGlobalNotificationAlerts"
import { Loading, OfflineBanner, TabBar } from "./ui"
import { useAppRealtime, useBadges } from "./lib/data"
import Legacy from "./screens/common/Legacy"

const Start = lazy(() => import("./screens/entry/Start"))
const Intro = lazy(() => import("./screens/entry/Intro"))
const Login = lazy(() => import("./screens/entry/Login"))
const Register = lazy(() => import("./screens/entry/Register"))
const Forgot = lazy(() => import("./screens/entry/Forgot"))

const ClientHome = lazy(() => import("./screens/client/Home"))
const Explore = lazy(() => import("./screens/client/Explore"))
const TalentScreen = lazy(() => import("./screens/client/Talent"))
const RequestFlow = lazy(() => import("./screens/client/RequestFlow"))
const Bookings = lazy(() => import("./screens/client/Bookings"))
const Favorites = lazy(() => import("./screens/client/Favorites"))
const ClientProfile = lazy(() => import("./screens/client/Profile"))

const ManagerDashboard = lazy(() => import("./screens/manager/Dashboard"))
const ManagerTalents = lazy(() => import("./screens/manager/Talents"))
const TalentWizard = lazy(() => import("./screens/manager/TalentWizard"))
const ManagerRequests = lazy(() => import("./screens/manager/Requests"))
const ManagerRequestDetail = lazy(() => import("./screens/manager/RequestDetail"))
const ManagerProfile = lazy(() => import("./screens/manager/Profile"))

const Messages = lazy(() => import("./screens/common/Messages"))
const Notifications = lazy(() => import("./screens/common/Notifications"))

// Pages du site reprises telles quelles dans l'app (moins utilisées au quotidien).
const page = (loader) => lazy(loader)
const L = {
  ResetPassword: page(() => import("@/pages/ResetPassword.jsx")),
  AuthCallback: page(() => import("@/pages/AuthCallback.jsx")),
  Conditions: page(() => import("@/pages/Conditions.jsx")),
  Confidentialite: page(() => import("@/pages/Confidentialite.jsx")),
  Cookies: page(() => import("@/pages/Cookies.jsx")),
  Cgv: page(() => import("@/pages/Cgv.jsx")),
  MentionsLegales: page(() => import("@/pages/MentionsLegales.jsx")),
  FAQ: page(() => import("@/pages/FAQ.jsx")),
  Contact: page(() => import("@/pages/Contact.jsx")),
  SignalerProbleme: page(() => import("@/pages/SignalerProbleme.jsx")),
  DataRights: page(() => import("@/pages/DataRights.jsx")),
  ClientSettings: page(() => import("@/pages/client/ClientSettings.jsx")),
  ClientProjects: page(() => import("@/pages/client/Projects.jsx")),
  ClientProjectForm: page(() => import("@/pages/client/ProjectForm.jsx")),
  ClientProjectDetail: page(() => import("@/pages/client/ProjectDetail.jsx")),
  ClientReview: page(() => import("@/pages/client/ReviewProject.jsx")),
  Subscription: page(() => import("@/pages/manager/Subscription.jsx")),
  PaymentTracking: page(() => import("@/pages/manager/PaymentTracking.jsx")),
  ManagerSettings: page(() => import("@/pages/manager/Settings.jsx")),
  Analytics: page(() => import("@/pages/manager/BusinessAnalytics.jsx")),
  Team: page(() => import("@/pages/manager/Team.jsx")),
  ManagerProjects: page(() => import("@/pages/manager/Projects.jsx")),
}

const legacy = (Component, fr, en, feature) => (
  <Legacy title={[fr, en]}>
    {feature ? <ManagerFeatureGate feature={feature}><Component /></ManagerFeatureGate> : <Component />}
  </Legacy>
)
const gated = (feature, node) => <ManagerFeatureGate feature={feature}>{node}</ManagerFeatureGate>

function homeFor(user) {
  return user?.role === "manager" ? "/manager/dashboard" : "/home"
}

function RequireAuth() {
  const { isAuthenticated, isLoading, user } = useAuth()
  const location = useLocation()
  if (isLoading && !user) return <Loading />
  if (!isAuthenticated || !user) {
    setReturnTo(`${location.pathname}${location.search}`)
    return <Navigate to="/" replace />
  }
  if (["admin", "superadmin"].includes(user.role)) return <AdminNotice />
  return <Outlet />
}

function RequireRole({ role }) {
  const { user } = useAuth()
  if (user?.role !== role) return <Navigate to={homeFor(user)} replace />
  return <Outlet />
}

function Shell() {
  const { user } = useAuth()
  const { data: badges } = useBadges(user)
  useAppRealtime(user?.authId)
  useGlobalNotificationAlerts(user?.authId)
  usePresenceTracker(user?.authId)
  return (
    <>
      <Outlet />
      <TabBar role={user?.role} badges={badges || {}} />
    </>
  )
}

function Plain() {
  const { user } = useAuth()
  useAppRealtime(user?.authId)
  useGlobalNotificationAlerts(user?.authId)
  usePresenceTracker(user?.authId)
  return <Outlet />
}

function AdminNotice() {
  const { logout } = useAuth()
  return (
    <main className="ka-screen" style={{ justifyContent: "center", textAlign: "center", gap: 16 }}>
      <span className="ka-logo">KORA</span>
      <p className="ka-sub">L'administration se fait uniquement depuis le site web, sur un ordinateur.</p>
      <button type="button" className="ka-btn ghost" onClick={() => logout()}>Se déconnecter</button>
    </main>
  )
}

function HomeRedirect() {
  const { user } = useAuth()
  return <Navigate to={homeFor(user)} replace />
}

export default function NativeApp() {
  const { setTheme } = useTheme()

  // L'app est en noir et or : les pages du site reprises ici s'affichent en sombre.
  useEffect(() => { setTheme("dark") }, [setTheme])

  return (
    <div className="ka-app">
      <ScrollToTop />
      <NativeBridge />
      <OfflineBanner />
      <Toaster position="top-center" theme="dark" richColors closeButton={false} toastOptions={{ style: { marginTop: "env(safe-area-inset-top)" } }} />
      <MaintenanceGate>
        <Suspense fallback={<Loading />}>
          <Routes>
            <Route path="/" element={<Start />} />
            <Route path="/bienvenue/:role" element={<Intro />} />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/forgot-password" element={<Forgot />} />
            <Route path="/reset-password" element={legacy(L.ResetPassword, "Nouveau mot de passe", "New password")} />
            <Route path="/auth/callback" element={<L.AuthCallback />} />

            <Route path="/conditions" element={legacy(L.Conditions, "Conditions d'utilisation", "Terms of use")} />
            <Route path="/confidentialite" element={legacy(L.Confidentialite, "Confidentialité", "Privacy")} />
            <Route path="/cookies" element={legacy(L.Cookies, "Cookies", "Cookies")} />
            <Route path="/cgv" element={legacy(L.Cgv, "Conditions de vente", "Terms of sale")} />
            <Route path="/mentions-legales" element={legacy(L.MentionsLegales, "Mentions légales", "Legal notice")} />
            <Route path="/faq" element={legacy(L.FAQ, "Questions fréquentes", "FAQ")} />
            <Route path="/contact" element={legacy(L.Contact, "Contact", "Contact")} />
            <Route path="/signaler-un-probleme" element={legacy(L.SignalerProbleme, "Signaler un problème", "Report a problem")} />

            <Route element={<RequireAuth />}>
              <Route element={<Shell />}>
                <Route path="/messages" element={<Messages />} />
              </Route>
              <Route element={<Plain />}>
                <Route path="/talent/:id" element={<TalentScreen />} />
                <Route path="/notifications" element={<Notifications />} />
                <Route path="/mes-donnees" element={legacy(L.DataRights, "Mes données", "My data")} />
              </Route>

              <Route element={<RequireRole role="client" />}>
                <Route element={<Shell />}>
                  <Route path="/home" element={<ClientHome />} />
                  <Route path="/explorer" element={<Explore />} />
                  <Route path="/reservations" element={<Bookings />} />
                  <Route path="/profil" element={<ClientProfile />} />
                </Route>
                <Route element={<Plain />}>
                  <Route path="/talent/:id/demande" element={<RequestFlow />} />
                  <Route path="/favoris" element={<Favorites />} />
                  <Route path="/client/settings" element={legacy(L.ClientSettings, "Réglages", "Settings")} />
                  <Route path="/client/projects" element={legacy(L.ClientProjects, "Mes projets", "My projects")} />
                  <Route path="/client/projects/new" element={legacy(L.ClientProjectForm, "Nouveau projet", "New project")} />
                  <Route path="/client/projects/:id/edit" element={legacy(L.ClientProjectForm, "Modifier le projet", "Edit project")} />
                  <Route path="/client/projects/:id/review" element={legacy(L.ClientReview, "Laisser un avis", "Leave a review")} />
                  <Route path="/client/projects/:id" element={legacy(L.ClientProjectDetail, "Projet", "Project")} />
                </Route>
                <Route path="/client/dashboard" element={<Navigate to="/home" replace />} />
                <Route path="/client/browse" element={<Navigate to="/explorer" replace />} />
                <Route path="/client/requests" element={<Navigate to="/reservations" replace />} />
                <Route path="/client/favorites" element={<Navigate to="/favoris" replace />} />
                <Route path="/client/notifications" element={<Navigate to="/notifications" replace />} />
                <Route path="/client/profile" element={<Navigate to="/profil" replace />} />
              </Route>

              <Route element={<RequireRole role="manager" />}>
                <Route element={<Shell />}>
                  <Route path="/manager/dashboard" element={<ManagerDashboard />} />
                  <Route path="/manager/talents" element={<ManagerTalents />} />
                  <Route path="/manager/requests" element={gated("requests", <ManagerRequests />)} />
                  <Route path="/manager/profil" element={<ManagerProfile />} />
                </Route>
                <Route element={<Plain />}>
                  <Route path="/manager/talents/nouveau" element={<TalentWizard />} />
                  <Route path="/manager/talents/:id/modifier" element={<TalentWizard />} />
                  <Route path="/manager/requests/:id" element={gated("requests", <ManagerRequestDetail />)} />
                  <Route path="/manager/subscription" element={legacy(L.Subscription, "Abonnement", "Subscription")} />
                  <Route path="/manager/payment-tracking" element={legacy(L.PaymentTracking, "Suivi des paiements", "Payments")} />
                  <Route path="/manager/settings" element={legacy(L.ManagerSettings, "Réglages", "Settings")} />
                  <Route path="/manager/analytics" element={legacy(L.Analytics, "Statistiques", "Statistics", "analytics")} />
                  <Route path="/manager/team" element={legacy(L.Team, "Équipe", "Team", "team")} />
                  <Route path="/manager/projects" element={legacy(L.ManagerProjects, "Projets", "Projects", "projects")} />
                </Route>
                <Route path="/manager/notifications" element={<Navigate to="/notifications" replace />} />
              </Route>

              <Route path="/app" element={<HomeRedirect />} />
            </Route>

            <Route path="/subscription-expired" element={<Navigate to="/manager/subscription" replace />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </MaintenanceGate>
    </div>
  )
}
