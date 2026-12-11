import { Navigate, Outlet } from "react-router-dom"
import { useAuth } from "@/lib/AuthContext.jsx"
import { Loader2 } from "lucide-react"
import { cn } from "@/lib/utils.js"
import { useI18n } from "@/i18n/kora-i18n.jsx"
import { lazy, Suspense } from "react"
import { ADMIN_HOME, SUPERADMIN_HOME } from "@/lib/adminRoutes.js"

const PageNotFound = lazy(() => import("@/lib/PageNotFound.jsx"))

function Hidden() {
  return (
    <Suspense fallback={null}>
      <PageNotFound />
    </Suspense>
  )
}

const VALID_ROLES = ["client", "manager", "admin", "superadmin"]

// Garde de rôle uniquement. Les droits liés à l'abonnement d'un manager
// (lecture seule après expiration, fonctionnalités par formule) sont appliqués
// par la base (RLS, triggers, RPC) et par ManagerFeatureGate.
// hideWhenDenied : pour l'administration, un visiteur non autorisé voit « Page introuvable »
// au lieu d'être redirigé (on ne révèle pas que l'espace existe).
export default function RoleGuard({ allowedRoles = [], hideWhenDenied = false, children }) {
  const { user, session, isLoading } = useAuth()
  const { language } = useI18n()

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-3">
          <Loader2
            className={cn("h-10 w-10 text-gold animate-spin")}
            aria-label={language === "en" ? "Checking" : "Vérification"}
          />
          <p className="text-sm text-muted-foreground">
            {language === "en" ? "Checking…" : "Vérification..."}
          </p>
        </div>
      </div>
    )
  }

  if (!user || !session) {
    return hideWhenDenied ? <Hidden /> : <Navigate to="/login" replace />
  }

  const safeAllowedRoles = allowedRoles
    .map((role) => String(role || "").trim().toLowerCase())
    .filter((role) => VALID_ROLES.includes(role))

  const currentRole = String(user.role || "").trim().toLowerCase()

  if (!VALID_ROLES.includes(currentRole)) {
    return hideWhenDenied ? <Hidden /> : <Navigate to="/home" replace />
  }

  if (!safeAllowedRoles.includes(currentRole)) {
    if (hideWhenDenied && !["admin", "superadmin"].includes(currentRole)) return <Hidden />
    if (currentRole === "superadmin") return <Navigate to={SUPERADMIN_HOME} replace />
    if (currentRole === "admin") return <Navigate to={ADMIN_HOME} replace />
    if (currentRole === "manager") return <Navigate to="/manager/dashboard" replace />
    return <Navigate to="/home" replace />
  }

  return children ?? <Outlet />
}
