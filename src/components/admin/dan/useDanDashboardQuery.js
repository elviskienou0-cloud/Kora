import { useQuery } from "@tanstack/react-query"
import { supabase } from "@/lib/supabase"

export const PAID = ["paid", "approved"]
const CLOSED_REQUESTS = ["completed", "rejected", "declined", "cancelled"]
const WAITING_REQUESTS = ["pending", "new"]
const CLOSED_REPORTS = ["resolved", "dismissed", "closed", "rejected"]

export function lastMonths(count = 12, now = new Date()) {
  return Array.from({ length: count }, (_, index) => {
    const date = new Date(now.getFullYear(), now.getMonth() - (count - 1 - index), 1)
    return { year: date.getFullYear(), month: date.getMonth(), date }
  })
}

function monthlyCounts(rows, months, dateOf, weightOf = () => 1) {
  return months.map(({ year, month }) =>
    rows.reduce((sum, row) => {
      const raw = dateOf(row)
      if (!raw) return sum
      const at = new Date(raw)
      return at.getFullYear() === year && at.getMonth() === month ? sum + weightOf(row) : sum
    }, 0)
  )
}

const lower = (value) => String(value || "").toLowerCase()

export function useDanDashboardQuery() {
  return useQuery({
    queryKey: ["dan-dashboard"],
    staleTime: 30_000,
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
    queryFn: async () => {
      const months = lastMonths(12)
      const since = months[0].date.toISOString()

      const [
        overviewResult,
        managersResult,
        paymentsResult,
        pendingResult,
        subscriptionsResult,
        requestsResult,
        reportsResult,
        settingsResult,
        accessResult,
        oldPendingResult,
      ] = await Promise.all([
        supabase.rpc("admin_dashboard_overview"),
        supabase.from("profiles").select("created_at").eq("role", "manager").gte("created_at", since),
        supabase.from("payments").select("amount,status,paid_at,created_at,currency").gte("created_at", since),
        supabase.from("payments")
          .select("id,user_id,plan_id,amount,currency,created_at", { count: "exact" })
          .eq("status", "pending")
          .order("created_at", { ascending: true })
          .limit(4),
        supabase.from("subscriptions").select("plan,plan_id,status,ends_at,current_period_end,trial_end"),
        supabase.from("requests").select("status,created_at"),
        supabase.from("reports").select("status,created_at"),
        supabase.rpc("get_kora_settings"),
        supabase.rpc("get_my_admin_access"),
        supabase.from("payments").select("id", { count: "exact", head: true })
          .eq("status", "pending")
          .lt("created_at", new Date(Date.now() - 48 * 3600_000).toISOString()),
      ])

      if (overviewResult.error) throw overviewResult.error

      const pendingRows = pendingResult.data || []
      const userIds = [...new Set(pendingRows.map((row) => row.user_id).filter(Boolean))]
      const namesResult = userIds.length
        ? await supabase.from("profiles").select("id,name").in("id", userIds)
        : { data: [] }
      const names = new Map((namesResult.data || []).map((row) => [row.id, row.name]))

      const overview = overviewResult.data || {}
      const totals = overview.totals || {}
      const payments = paymentsResult.data || []
      const requests = requestsResult.data || []
      const reports = reportsResult.data || []
      const subscriptions = subscriptionsResult.data || []

      const newManagers = monthlyCounts(managersResult.data || [], months, (row) => row.created_at)
      const managersBefore = Math.max(0, Number(totals.managers || 0) - newManagers.reduce((a, b) => a + b, 0))
      let running = managersBefore
      const managersSeries = newManagers.map((count) => (running += count))

      const paidRows = payments.filter((row) => PAID.includes(lower(row.status)))
      const revenueSeries = monthlyCounts(paidRows, months, (row) => row.paid_at || row.created_at, (row) => Number(row.amount || 0))

      const openRequests = requests.filter((row) => !CLOSED_REQUESTS.includes(lower(row.status)))
      const openReports = reports.filter((row) => !CLOSED_REPORTS.includes(lower(row.status)))

      const now = Date.now()
      const activeSubscriptions = subscriptions.filter((row) => {
        const end = row.current_period_end || row.ends_at
        return ["active", "trialing"].includes(lower(row.status)) && (!end || new Date(end).getTime() >= now)
      })
      const plans = ["free", "pro", "business"].map((id) => ({
        id,
        count: activeSubscriptions.filter((row) => lower(row.plan_id || row.plan).includes(id)).length,
      }))

      const weekAhead = now + 7 * 86400_000
      const trialsEndingSoon = activeSubscriptions.filter((row) => {
        if (!lower(row.plan_id || row.plan).includes("free")) return false
        const end = new Date(row.trial_end || row.current_period_end || row.ends_at || 0).getTime()
        return end >= now && end <= weekAhead
      }).length
      const reportsOlderThan5Days = openReports.filter((row) => new Date(row.created_at).getTime() < now - 5 * 86400_000).length

      const access = Array.isArray(accessResult.data) ? accessResult.data[0] : accessResult.data
      const permissions = Array.isArray(access?.permissions) ? access.permissions : []
      const maintenanceValue = (settingsResult.data || []).find((item) => item.key === "maintenance_mode")?.value

      return {
        months: months.map(({ date }) => date),
        totals,
        previous: overview.previous || {},
        paymentsPrevMonth: overview.payments_prev_month,
        managersSeries,
        newManagersThisMonth: newManagers.at(-1),
        revenueSeries,
        requestsSeries: monthlyCounts(requests, months, (row) => row.created_at),
        openRequestsCount: openRequests.length,
        waitingRequestsCount: openRequests.filter((row) => WAITING_REQUESTS.includes(lower(row.status))).length,
        reportsSeries: monthlyCounts(reports, months, (row) => row.created_at),
        openReportsCount: openReports.length,
        oldReportsCount: reportsOlderThan5Days,
        oldPendingPaymentsCount: oldPendingResult.error ? null : oldPendingResult.count ?? 0,
        trialsEndingSoon,
        pendingPaymentsCount: pendingResult.error ? null : pendingResult.count ?? pendingRows.length,
        pendingPayments: pendingRows.map((row) => ({ ...row, name: names.get(row.user_id) || "" })),
        activeSubscriptionsCount: activeSubscriptions.length,
        plans,
        payments,
        maintenance: settingsResult.error ? null : maintenanceValue === true || maintenanceValue === "true",
        canValidatePayments: permissions.includes("*") || permissions.includes("payments.validate"),
        errors: {
          managers: Boolean(managersResult.error),
          payments: Boolean(paymentsResult.error),
          pending: Boolean(pendingResult.error),
          subscriptions: Boolean(subscriptionsResult.error),
          requests: Boolean(requestsResult.error),
          reports: Boolean(reportsResult.error),
        },
      }
    },
  })
}

export function useAuditFeedQuery() {
  return useQuery({
    queryKey: ["dan-dashboard", "audit"],
    staleTime: 15_000,
    refetchInterval: 30_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("admin_audit_logs")
        .select("id,action,entity_type,created_at")
        .order("created_at", { ascending: false })
        .limit(8)
      if (error) throw error
      return data || []
    },
  })
}

export function useSecurityScoreQuery() {
  return useQuery({
    queryKey: ["dan-dashboard", "security-score"],
    staleTime: 60_000,
    refetchInterval: 300_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("admin_security_score")
      if (error) throw error
      return data
    },
  })
}
