import { useNavigate } from "react-router-dom"
import AdminDashboardView from "@/components/admin/AdminDashboardView.jsx"

export default function SuperAdminPanel() {
  const navigate = useNavigate()

  const goTo = (view = "dashboard") => {
    navigate(view === "dashboard" ? "/admin" : `/admin?view=${view}`)
  }

  return <AdminDashboardView onNavigate={goTo} />
}
