import { useCallback, useEffect, useState } from "react"
import { Navigate, useLocation } from "react-router-dom"
import { useAuth } from "@/lib/AuthContext.jsx"
import { fetchPublicSetting } from "@/lib/supabase"
import MaintenancePage from "@/pages/Maintenance.jsx"
import { adminHomeFor } from "@/lib/adminRoutes.js"

const ADMIN_ROLES = new Set(["admin", "dan"])
const ANONYMOUS_AUTH_PATHS = new Set([
  "/login",
  "/forgot-password",
  "/reset-password",
  "/auth/callback",
])

// Pendant la vérification du compte, ces écrans restent affichés : les démonter
// effacerait le formulaire et le message d'erreur de la connexion.
const FORM_AUTH_PATHS = new Set(["/login", "/register", "/forgot-password", "/reset-password"])

function LoadingMaintenanceCheck() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#0B0B0C]" role="status" aria-label="Vérification de la disponibilité de KORA">
      <span className="h-8 w-8 animate-spin rounded-full border-2 border-[#E0A526] border-r-transparent" />
    </div>
  )
}

export default function MaintenanceGate({ children }) {
  const { user, isLoading } = useAuth()
  const location = useLocation()
  const [maintenanceEnabled, setMaintenanceEnabled] = useState(null)
  const [started, setStarted] = useState(false)

  useEffect(() => {
    if (!isLoading) setStarted(true)
  }, [isLoading])

  const refreshMaintenanceStatus = useCallback(async () => {
    try {
      const value = await fetchPublicSetting("maintenance_mode")
      setMaintenanceEnabled(value === true || value === "true")
    } catch (error) {
      console.error("KORA maintenance status:", error)
      setMaintenanceEnabled((current) => current ?? false)
    }
  }, [])

  useEffect(() => {
    void refreshMaintenanceStatus()

    const intervalId = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void refreshMaintenanceStatus()
      }
    }, 60_000)

    const refreshWhenVisible = () => {
      if (document.visibilityState === "visible") {
        void refreshMaintenanceStatus()
      }
    }

    document.addEventListener("visibilitychange", refreshWhenVisible)
    window.addEventListener("focus", refreshWhenVisible)

    return () => {
      window.clearInterval(intervalId)
      document.removeEventListener("visibilitychange", refreshWhenVisible)
      window.removeEventListener("focus", refreshWhenVisible)
    }
  }, [refreshMaintenanceStatus])

  const role = String(user?.role || "").trim().toLowerCase()
  const isAdmin = ADMIN_ROLES.has(role)
  const currentPath = `${location.pathname}${location.search}${location.hash}`

  if (isLoading && !(started && FORM_AUTH_PATHS.has(location.pathname))) return <LoadingMaintenanceCheck />

  if (isAdmin) {
    if (location.pathname === "/maintenance") {
      return <Navigate to={adminHomeFor(role)} replace />
    }
    return children
  }

  if (maintenanceEnabled === null) {
    return <LoadingMaintenanceCheck />
  }

  if (!maintenanceEnabled) {
    if (location.pathname === "/maintenance") {
      const returnTo = location.state?.from || "/"
      return <Navigate to={returnTo} replace />
    }
    return children
  }

  if (!user && ANONYMOUS_AUTH_PATHS.has(location.pathname)) {
    return children
  }

  if (location.pathname === "/maintenance") {
    return <MaintenancePage />
  }

  return <Navigate to="/maintenance" replace state={{ from: currentPath }} />
}
