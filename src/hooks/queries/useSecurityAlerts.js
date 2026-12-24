import { useQuery } from "@tanstack/react-query"

import { detectThreats } from "@/lib/securityRules.js"
import { supabase } from "@/lib/supabase"

const WINDOW_DAYS = 30
const PAGE = 1000
const MAX_PAGES = 20

async function readAll(table, columns, refine = (query) => query) {
  const rows = []
  for (let page = 0; page < MAX_PAGES; page += 1) {
    const { data, error } = await refine(supabase.from(table).select(columns))
      .order("created_at", { ascending: false }).order("id").range(page * PAGE, page * PAGE + PAGE - 1)
    if (error) throw error
    rows.push(...(data || []))
    if ((data || []).length < PAGE) break
  }
  return rows
}

const SOURCES = {
  // Tout l'historique : il faut connaître les appareils habituels pour repérer un nouveau.
  logins: () => readAll("admin_login_events", "id,user_id,event,user_agent,ip,created_at"),
  audit: (since) => readAll("admin_audit_logs", "id,actor_id,action,metadata,created_at", since),
  admins: () => readAll("profiles", "id,name,role,is_suspended,created_at", (query) => query.in("role", ["admin", "dan"])),
  signups: (since) => readAll("profiles", "id,created_at", since),
  payments: (since) => readAll("payments", "id,user_id,amount,status,validated_by,metadata,paid_at,created_at", since),
  messages: (since) => readAll("messages", "id,sender_id,created_at", since),
  requests: (since) => readAll("requests", "id,client_id,created_at", since),
  reviews: (since) => readAll("reviews", "id,reviewer_id,client_id,created_at", since),
  reports: (since) => readAll("reports", "id,target_type,target_id,created_at", since),
}

// Les alertes classées sont gardées dans les préférences du compte CEO : le
// journal d'audit refuse, à dessein, toute écriture venant du navigateur.
async function readPreferences() {
  const { data: { session } } = await supabase.auth.getSession()
  const userId = session?.user?.id
  if (!userId) throw new Error("Session expirée.")
  const { data, error } = await supabase.from("profiles").select("preferences").eq("id", userId).single()
  if (error) throw error
  return { userId, preferences: data.preferences && typeof data.preferences === "object" ? data.preferences : {} }
}

export async function acknowledgeAlert(key) {
  const { userId, preferences } = await readPreferences()
  const recent = Object.entries({ ...preferences.security_seen, [key]: new Date().toISOString() })
    .sort((a, b) => b[1].localeCompare(a[1])).slice(0, 300)
  const { data, error } = await supabase.from("profiles")
    .update({ preferences: { ...preferences, security_seen: Object.fromEntries(recent) } }).eq("id", userId).select("id")
  if (error) throw error
  if (!data?.length) throw new Error("L'alerte n'a pas été classée.")
}

async function loadAlerts() {
  const limit = new Date(Date.now() - WINDOW_DAYS * 86_400_000).toISOString()
  const since = (query) => query.gte("created_at", limit)
  const keys = Object.keys(SOURCES)
  const results = await Promise.allSettled(keys.map((key) => SOURCES[key](since)))
  const data = {}
  const missing = []
  results.forEach((result, index) => {
    if (result.status === "fulfilled") data[keys[index]] = result.value
    else missing.push(keys[index])
  })
  if (missing.length === keys.length) throw new Error("Les traces de sécurité n'ont pas pu être lues.")

  const ids = [...new Set([
    ...(data.logins || []).map((row) => row.user_id), ...(data.audit || []).map((row) => row.actor_id),
    ...detectThreats(data, { names: { get: (id) => id } }).map((alert) => alert.query),
    ...(data.payments || []).map((row) => row.user_id),
  ].filter(Boolean))].slice(0, 300)
  const { data: profiles } = ids.length ? await supabase.from("profiles").select("id,name").in("id", ids) : { data: [] }
  const names = new Map((profiles || []).map((row) => [row.id, row.name || "Compte sans nom"]))

  const { preferences } = await readPreferences()
  const seen = new Map(Object.entries(preferences.security_seen || {}))
  const alerts = detectThreats(data, { names })
    .filter((alert) => Date.now() - new Date(alert.at).getTime() <= WINDOW_DAYS * 86_400_000)
    .map((alert) => ({ ...alert, seenAt: seen.get(alert.key) || null }))
  return { alerts, missing, checkedAt: new Date().toISOString() }
}

export const SECURITY_ALERTS_KEY = ["admin-security-alerts"]

export function useSecurityAlerts({ enabled = true } = {}) {
  return useQuery({ queryKey: SECURITY_ALERTS_KEY, enabled, queryFn: loadAlerts, staleTime: 30_000, refetchInterval: 60_000 })
}
