import { useQuery } from "@tanstack/react-query"
import { supabase } from "@/lib/supabase"

export function useAdminSiteAnalyticsQuery({ period = "30d", startDate = null, endDate = null, enabled = true } = {}) {
  return useQuery({
    queryKey: ["admin-site-analytics", period, startDate, endDate],
    enabled,
    staleTime: 20_000,
    refetchInterval: 30_000,
    refetchOnWindowFocus: true,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("admin_site_analytics", {
        p_period: period,
        p_start_date: startDate,
        p_end_date: endDate,
      })
      if (error) throw error
      return data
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
