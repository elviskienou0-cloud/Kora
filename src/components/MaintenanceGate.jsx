import { useCallback, useEffect, useState } from "react"
import { Navigate, useLocation } from "react-router-dom"
import { useAuth } from "@/lib/AuthContext.jsx"
import { supabase } from "@/lib/supabase"
import MaintenancePage from "@/pages/Maintenance.jsx"
import { adminHomeFor } from "@/lib/adminRoutes.js"

const ADMIN_ROLES = new Set(["admin", "superadmin"])
const ANONYMOUS_AUTH_PATHS = new Set([
  "/login",
  "/forgot-password",
  "/reset-password",
  "/auth/callback",
])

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

  const refreshMaintenanceStatus = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from("app_settings")
        .select("value")
        .eq("key", "maintenance_mode")
        .eq("is_public", true)
        .maybeSingle()

      if (error) throw error
      setMaintenanceEnabled(data?.value === true || data?.value === "true")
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
    }, 5000)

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

  if (isLoading) return <LoadingMaintenanceCheck />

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
