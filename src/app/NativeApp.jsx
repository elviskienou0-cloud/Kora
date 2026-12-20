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
import FeatureGate from "./FeatureGate"
import { useAuth } from "@/lib/AuthContext"
import { setReturnTo } from "@/lib/authReturnTo"
import { usePresenceTracker } from "@/lib/presence"
import { useGlobalNotificationAlerts } from "@/hooks/useGlobalNotificationAlerts"
import { Loading, OfflineBanner, TabBar } from "./ui"
import { useAppRealtime, useBadges } from "./lib/data"
import Doc from "./screens/common/Doc"
import AdminNotice from "./screens/common/AdminNotice"
import AnnouncementScreen from "./AnnouncementScreen"
import Splash from "./Splash"
import { useAppTheme, useSyncSiteTheme } from "./theme"
import { useTx } from "./tx"
import { useLiveUpdates } from "./lib/liveUpdate"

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

const Reset = lazy(() => import("./screens/entry/Reset"))
const Account = lazy(() => import("./screens/common/Account"))
const Help = { Faq: lazy(() => import("./screens/common/Help").then((m) => ({ default: m.FaqScreen }))), Contact: lazy(() => import("./screens/common/Help").then((m) => ({ default: m.ContactScreen }))) }
const P = {
  List: lazy(() => import("./screens/common/Projects").then((m) => ({ default: m.ProjectsList }))),
  Detail: lazy(() => import("./screens/common/Projects").then((m) => ({ default: m.ProjectDetail }))),
  Form: lazy(() => import("./screens/common/Projects").then((m) => ({ default: m.ProjectForm }))),
  Review: lazy(() => import("./screens/common/Projects").then((m) => ({ default: m.ReviewScreen }))),
}
const Subscription = lazy(() => import("./screens/manager/Subscription"))
const Analytics = lazy(() => import("./screens/manager/Analytics"))
const Team = lazy(() => import("./screens/manager/Team"))
const AuthCallback = lazy(() => import("@/pages/AuthCallback.jsx"))

// Textes légaux : contenu du site, remis en forme dans un écran de l'app.
const D = {
  Conditions: lazy(() => import("@/pages/Conditions.jsx")),
  Confidentialite: lazy(() => import("@/pages/Confidentialite.jsx")),
  Cookies: lazy(() => import("@/pages/Cookies.jsx")),
  Cgv: lazy(() => import("@/pages/Cgv.jsx")),
  MentionsLegales: lazy(() => import("@/pages/MentionsLegales.jsx")),
}
const doc = (Component, fr, en) => <Doc title={[fr, en]}><Component /></Doc>
const gated = (feature, node) => <FeatureGate feature={feature}>{node}</FeatureGate>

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
  if (["admin", "dan"].includes(user.role)) return <AdminNotice />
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

function HomeRedirect() {
  const { user } = useAuth()
  return <Navigate to={homeFor(user)} replace />
}

/** Comportement d'app : pas de rebond ni d'étirement en fin de page, pas de zoom à deux doigts. */
function useAppViewport() {
  useEffect(() => {
    document.documentElement.classList.add("ka-native")
    const meta = document.querySelector('meta[name="viewport"]')
    const previous = meta?.getAttribute("content")
    meta?.setAttribute("content", "width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover")
    return () => {
      document.documentElement.classList.remove("ka-native")
      if (meta && previous) meta.setAttribute("content", previous)
    }
  }, [])
}

export default function NativeApp() {
  const { effective } = useAppTheme()
  const { tx } = useTx()
  useSyncSiteTheme(effective)
  useAppViewport()
  useLiveUpdates(tx)

  return (
    <div className={`ka-app${effective === "light" ? " ka-light" : ""}`}>
      <ScrollToTop />
      <NativeBridge />
      <Splash />
      <OfflineBanner />
      <Toaster position="top-center" theme={effective} richColors closeButton={false} toastOptions={{ style: { marginTop: "env(safe-area-inset-top)" } }} />
      <MaintenanceGate>
        <Suspense fallback={<Loading />}>
          <Routes>
            <Route path="/" element={<Start />} />
            <Route path="/bienvenue/:role" element={<Intro />} />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/forgot-password" element={<Forgot />} />
            <Route path="/reset-password" element={<Reset />} />
            <Route path="/auth/callback" element={<AuthCallback />} />

            <Route path="/conditions" element={doc(D.Conditions, "Conditions d'utilisation", "Terms of use")} />
            <Route path="/confidentialite" element={doc(D.Confidentialite, "Confidentialité", "Privacy")} />
            <Route path="/cookies" element={doc(D.Cookies, "Cookies", "Cookies")} />
            <Route path="/cgv" element={doc(D.Cgv, "Conditions de vente", "Terms of sale")} />
            <Route path="/mentions-legales" element={doc(D.MentionsLegales, "Mentions légales", "Legal notice")} />
            <Route path="/faq" element={<Help.Faq />} />
            <Route path="/contact" element={<Help.Contact />} />
            <Route path="/signaler-un-probleme" element={<Help.Contact />} />

            <Route element={<RequireAuth />}>
              <Route element={<Shell />}>
                <Route path="/messages" element={<Messages />} />
              </Route>
              <Route element={<Plain />}>
                <Route path="/talent/:id" element={<TalentScreen />} />
                <Route path="/notifications" element={<Notifications />} />
                <Route path="/mes-donnees" element={<Navigate to="/compte" replace />} />
                <Route path="/compte" element={<Account />} />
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
                  <Route path="/client/settings" element={<Navigate to="/compte" replace />} />
                  <Route path="/client/projects" element={<P.List />} />
                  <Route path="/client/projects/new" element={<P.Form />} />
                  <Route path="/client/projects/:id/edit" element={<P.Form />} />
                  <Route path="/client/projects/:id/review" element={<P.Review />} />
                  <Route path="/client/projects/:id" element={<P.Detail />} />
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
                  <Route path="/manager/subscription" element={<Subscription />} />
                  <Route path="/manager/payment-tracking" element={<Navigate to="/manager/subscription" replace />} />
                  <Route path="/manager/settings" element={<Navigate to="/compte" replace />} />
                  <Route path="/manager/analytics" element={gated("analytics", <Analytics />)} />
                  <Route path="/manager/team" element={gated("team", <Team />)} />
                  <Route path="/manager/projects" element={gated("projects", <P.List />)} />
                  <Route path="/manager/projects/:id" element={gated("projects", <P.Detail />)} />
                </Route>
                <Route path="/manager/notifications" element={<Navigate to="/notifications" replace />} />
              </Route>

              <Route path="/app" element={<HomeRedirect />} />
            </Route>

            <Route path="/subscription-expired" element={<Navigate to="/manager/subscription" replace />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
        <AnnouncementScreen />
      </MaintenanceGate>
    </div>
  )
}
