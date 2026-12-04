import { Navigate, Outlet } from "react-router-dom"
import { useAuth } from "@/lib/AuthContext.jsx"
import { Loader2 } from "lucide-react"
import { cn } from "@/lib/utils.js"
import { useI18n } from "@/i18n/kora-i18n.jsx"

const VALID_ROLES = ["client", "manager", "admin", "superadmin"]

// Garde de rôle uniquement. Les droits liés à l'abonnement d'un manager
// (lecture seule après expiration, fonctionnalités par formule) sont appliqués
// par la base (RLS, triggers, RPC) et par ManagerFeatureGate.
export default function RoleGuard({ allowedRoles = [], children }) {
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
    return <Navigate to="/login" replace />
  }

  const safeAllowedRoles = allowedRoles
    .map((role) => String(role || "").trim().toLowerCase())
    .filter((role) => VALID_ROLES.includes(role))

  const currentRole = String(user.role || "").trim().toLowerCase()

  if (!VALID_ROLES.includes(currentRole)) {
    return <Navigate to="/home" replace />
  }

  if (!safeAllowedRoles.includes(currentRole)) {
    if (currentRole === "superadmin") return <Navigate to="/superadmin" replace />
    if (currentRole === "admin") return <Navigate to="/admin" replace />
    if (currentRole === "manager") return <Navigate to="/manager/dashboard" replace />
    return <Navigate to="/home" replace />
  }

  return children ?? <Outlet />
}
