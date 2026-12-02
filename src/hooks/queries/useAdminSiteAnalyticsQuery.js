import { useQuery } from "@tanstack/react-query"
import { supabase } from "@/lib/supabase"

const DAY_MS = 24 * 60 * 60 * 1000

function previousRange(period, startDate, endDate) {
  const now = new Date()
  let start
  let days = 1

  if (period === "custom") {
    start = new Date(startDate)
    const end = new Date(endDate)
    days = Math.max(1, Math.floor((Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), end.getUTCDate()) - Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate())) / DAY_MS) + 1)
  } else {
    start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()))
    if (period === "7d") days = 7
    if (period === "30d") days = 30
    if (period === "12m") {
      start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 11, 1))
      const previousStart = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() - 12, 1))
      const previousEnd = new Date(start.getTime() - DAY_MS)
      return { start: previousStart.toISOString(), end: previousEnd.toISOString() }
    }
  }

  const previousStart = new Date(start.getTime() - days * DAY_MS)
  const previousEnd = new Date(start.getTime() - DAY_MS)
  return { start: previousStart.toISOString(), end: previousEnd.toISOString() }
}

export function useAdminSiteAnalyticsQuery({ period = "30d", startDate = null, endDate = null, enabled = true } = {}) {
  return useQuery({
    queryKey: ["admin-site-analytics", period, startDate, endDate],
    enabled,
    staleTime: 20_000,
    refetchInterval: 30_000,
    refetchOnWindowFocus: true,
    queryFn: async () => {
      const previous = previousRange(period, startDate, endDate)
      const [currentResult, previousResult] = await Promise.all([
        supabase.rpc("admin_site_analytics", {
          p_period: period,
          p_start_date: startDate,
          p_end_date: endDate,
        }),
        supabase.rpc("admin_site_analytics", {
          p_period: "custom",
          p_start_date: previous.start,
          p_end_date: previous.end,
        }),
      ])
      if (currentResult.error) throw currentResult.error
      return {
        ...(currentResult.data || {}),
        previous_series: previousResult.error ? [] : previousResult.data?.series || [],
        previous_summary: previousResult.error ? null : previousResult.data?.summary || null,
      }
    },
  })
}

export function formatCountryName(code) {
  if (!code || code === "UN") return "Inconnu"
  try {
    return new Intl.DisplayNames(["fr"], { type: "region" }).of(code) || code
  } catch {
    return code
  }
}
