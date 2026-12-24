import { useEffect } from "react"
import { useQuery } from "@tanstack/react-query"

import { queryClient } from "@/lib/queryClient"
import { supabase } from "@/lib/supabase"
import { resolveTalentProfileMediaUrl } from "@/lib/talentMedia"

const DAY = 86_400_000
const PAGE = 1000
const MAX_PAGES = 30
const PAID = ["paid", "approved"]
const CLOSED_REPORTS = ["resolved", "dismissed", "closed", "rejected"]

export const PERIODS = [
  { id: "7d", label: "7j", days: 7, points: 7 },
  { id: "30d", label: "30j", days: 30, points: 30 },
  { id: "90d", label: "90j", days: 90, points: 30 },
  { id: "1y", label: "1 an", days: 365, points: 12 },
]

// PostgREST limite chaque réponse à 1 000 lignes : on lit la suite page par page.
async function fetchAll(build) {
  const rows = []
  for (let page = 0; page < MAX_PAGES; page += 1) {
    const { data, error } = await build().range(page * PAGE, page * PAGE + PAGE - 1)
    if (error) throw error
    rows.push(...(data || []))
    if ((data || []).length < PAGE) return rows
  }
  return rows
}

async function countRows(table, refine = (query) => query) {
  const { count, error } = await refine(supabase.from(table).select("id", { count: "exact", head: true }))
  if (error) throw error
  return count ?? 0
}

async function latest(table, columns, limit, refine = (query) => query) {
  const { data, error } = await refine(supabase.from(table).select(columns)).order("created_at", { ascending: false }).limit(limit)
  if (error) throw error
  return data || []
}

/** Bornes de fin de chaque point du graphique, de la plus ancienne à maintenant. */
export function periodPoints({ days, points }, now = Date.now()) {
  const step = (days * DAY) / points
  return Array.from({ length: points + 1 }, (_, index) => now - (points - index) * step)
}

/** Total cumulé à chaque borne : ce qui existait avant, plus les créations jusque-là. */
export function cumulative(before, dates, bounds, weightOf = () => 1) {
  const sorted = [...dates].sort((a, b) => a.at - b.at)
  let index = 0
  let total = before
  return bounds.map((bound) => {
    while (index < sorted.length && sorted[index].at <= bound) {
      total += weightOf(sorted[index])
      index += 1
    }
    return total
  })
}

/** Évolution en %, ou null quand la période précédente est vide (aucun pourcentage honnête possible). */
export function growth(series) {
  if (!series?.length || !series[0]) return null
  return Math.round(((series.at(-1) - series[0]) / series[0]) * 100)
}

async function growthSeries(table, bounds, refine) {
  const start = new Date(bounds[0]).toISOString()
  const [before, rows] = await Promise.all([
    countRows(table, (query) => refine(query).lte("created_at", start)),
    fetchAll(() => refine(supabase.from(table).select("id,created_at")).gt("created_at", start).order("created_at").order("id")),
  ])
  return cumulative(before, rows.map((row) => ({ at: new Date(row.created_at).getTime() })), bounds)
}

const all = (query) => query

export function useCeoEvolution(periodId) {
  return useQuery({
    queryKey: ["ceo", "evolution", periodId],
    staleTime: 30_000,
    refetchInterval: 60_000,
    placeholderData: (previous) => previous,
    queryFn: async () => {
      const period = PERIODS.find((item) => item.id === periodId) || PERIODS[1]
      const bounds = periodPoints(period)
      const [users, requests, talents] = await Promise.all([
        growthSeries("profiles", bounds, all),
        growthSeries("requests", bounds, all),
        growthSeries("talent_profiles", bounds, all),
      ])
      return bounds.map((at, index) => ({ at, users: users[index], requests: requests[index], talents: talents[index] }))
    },
  })
}

// Un bloc en erreur ne doit pas vider toute la page.
async function settle(entries) {
  const keys = Object.keys(entries)
  const results = await Promise.allSettled(Object.values(entries))
  const data = {}
  const errors = {}
  results.forEach((result, index) => {
    if (result.status === "fulfilled") data[keys[index]] = result.value
    else errors[keys[index]] = true
  })
  return { data, errors }
}

async function namesOf(table, columns, ids) {
  const unique = [...new Set(ids.filter(Boolean))]
  if (!unique.length) return new Map()
  const { data, error } = await supabase.from(table).select(columns).in("id", unique)
  if (error) throw error
  return new Map((data || []).map((row) => [row.id, row]))
}

export const talentName = (talent) => [talent?.first_name, talent?.last_name].filter(Boolean).join(" ") || talent?.title || "Talent sans nom"

export function useCeoOverview() {
  return useQuery({
    queryKey: ["ceo", "overview"],
    staleTime: 30_000,
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
    queryFn: async () => {
      const bounds = periodPoints(PERIODS[1])
      const { data, errors } = await settle({
        users: growthSeries("profiles", bounds, all),
        managers: growthSeries("profiles", bounds, (query) => query.eq("role", "manager")),
        talents: growthSeries("talent_profiles", bounds, all),
        requests: growthSeries("requests", bounds, all),
        payments: fetchAll(() => supabase.from("payments").select("id,amount,paid_at,created_at").in("status", PAID).order("created_at").order("id")),
        clientsCount: countRows("profiles", (query) => query.eq("role", "client")),
        adminsCount: countRows("profiles", (query) => query.in("role", ["admin", "dan"])),
        categories: supabase.from("categories").select("id,name,slug").then(({ data: rows, error }) => { if (error) throw error; return rows || [] }),
        talentCategories: fetchAll(() => supabase.from("talent_profiles").select("id,category_id").eq("status", "published").order("id")),
        plans: supabase.from("plans").select("id,name,price,talent_limit,trial_days,duration_months,is_active").order("price").then(({ data: rows, error }) => { if (error) throw error; return rows || [] }),
        lastPayments: latest("payments", "id,user_id,plan_id,amount,currency,status,created_at", 3),
        lastRequests: latest("requests", "id,client_id,talent_id,status,created_at", 3),
        newAccounts: latest("profiles", "id,role,created_at", 5),
        newRequests: latest("requests", "id,created_at", 5),
        newTalents: latest("talent_profiles", "id,created_at", 5, (query) => query.eq("status", "published")),
        newPayments: latest("payments", "id,amount,paid_at,created_at", 5, (query) => query.in("status", PAID)),
        closedReports: supabase.from("reports").select("id,resolved_at").in("status", CLOSED_REPORTS).not("resolved_at", "is", null).order("resolved_at", { ascending: false }).limit(5)
          .then(({ data: rows, error }) => { if (error) throw error; return rows || [] }),
      })
      if (Object.keys(errors).length && !Object.keys(data).length) throw new Error("Aucune donnée n'a pu être chargée.")

      const payers = await namesOf("profiles", "id,name", [
        ...(data.lastPayments || []).map((row) => row.user_id),
        ...(data.lastRequests || []).map((row) => row.client_id),
      ])
      const talents = await namesOf("talent_profiles", "id,first_name,last_name,title,avatar_url", (data.lastRequests || []).map((row) => row.talent_id))
      await Promise.all([...talents.values()].map(async (talent) => {
        talent.avatar_url = await resolveTalentProfileMediaUrl(talent.avatar_url).catch(() => null)
      }))

      const paid = (data.payments || []).map((row) => ({ at: new Date(row.paid_at || row.created_at).getTime(), amount: Number(row.amount || 0) }))
      const paidSeries = data.payments && cumulative(0, paid, bounds, (row) => row.amount)

      const byCategory = new Map()
      for (const row of data.talentCategories || []) byCategory.set(row.category_id, (byCategory.get(row.category_id) || 0) + 1)
      const talentTotal = (data.talentCategories || []).length
      const topCategories = (data.categories || [])
        .map((category) => ({ ...category, count: byCategory.get(category.id) || 0 }))
        .filter((category) => category.count > 0)
        .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "fr"))
        .slice(0, 5)
        .map((category) => ({ ...category, share: (category.count / talentTotal) * 100 }))

      const ROLE_EVENT = { manager: "Nouveau manager inscrit", client: "Nouveau client inscrit" }
      const activity = [
        ...(data.newAccounts || []).map((row) => ({ id: `u${row.id}`, kind: "account", label: ROLE_EVENT[row.role] || "Nouvel administrateur", at: row.created_at, to: `/lesid-01?view=${row.role === "manager" ? "managers" : row.role === "client" ? "clients" : "administrators"}` })),
        ...(data.newRequests || []).map((row) => ({ id: `r${row.id}`, kind: "request", label: "Demande de réservation reçue", at: row.created_at, to: "/lesid-01?view=requests" })),
        ...(data.newTalents || []).map((row) => ({ id: `t${row.id}`, kind: "talent", label: "Nouveau talent publié", at: row.created_at, to: "/lesid-01?view=talents" })),
        ...(data.newPayments || []).map((row) => ({ id: `p${row.id}`, kind: "payment", label: `Paiement confirmé (${new Intl.NumberFormat("fr-FR").format(row.amount)} FCFA)`, at: row.paid_at || row.created_at, to: "/lesid-01?view=payments" })),
        ...(data.closedReports || []).map((row) => ({ id: `s${row.id}`, kind: "report", label: "Signalement traité", at: row.resolved_at, to: "/lesid-01?view=moderation" })),
      ].sort((a, b) => new Date(b.at) - new Date(a.at)).slice(0, 5)

      return {
        errors,
        series: { users: data.users, managers: data.managers, talents: data.talents, requests: data.requests, payments: paidSeries },
        roles: { clients: data.clientsCount ?? 0, managers: data.managers?.at(-1) ?? 0, admins: data.adminsCount ?? 0 },
        topCategories,
        plans: data.plans || [],
        payments: (data.lastPayments || []).map((row) => ({ ...row, name: payers.get(row.user_id)?.name || "Compte sans nom" })),
        requests: (data.lastRequests || []).map((row) => ({ ...row, client: payers.get(row.client_id)?.name || "Compte sans nom", talent: talents.get(row.talent_id) })),
        activity,
      }
    },
  })
}

/** Compteurs du menu et de la barre du haut. */
export function useCeoBadges(userId) {
  return useQuery({
    queryKey: ["ceo", "badges", userId],
    enabled: Boolean(userId),
    staleTime: 20_000,
    refetchInterval: 60_000,
    queryFn: async () => {
      const { data, errors } = await settle({
        messages: countRows("messages", (query) => query.is("read_at", null)),
        notifications: countRows("notifications", (query) => query.eq("user_id", userId).eq("is_read", false)),
        maintenance: supabase.from("app_settings").select("value").eq("key", "maintenance_mode").maybeSingle()
          .then(({ data: row, error }) => { if (error) throw error; return row?.value === true || row?.value === "true" }),
      })
      return { messages: data.messages ?? 0, notifications: data.notifications ?? 0, maintenance: errors.maintenance ? null : data.maintenance }
    },
  })
}

/** Recharge les chiffres dès qu'une ligne change en base. */
export function useCeoLive() {
  useEffect(() => {
    let timer
    const refresh = () => {
      clearTimeout(timer)
      timer = setTimeout(() => queryClient.invalidateQueries({ queryKey: ["ceo"] }), 1500)
    }
    const channel = supabase.channel("kora-ceo-live")
    for (const table of ["talent_profiles", "requests", "payments", "messages", "notifications"]) {
      channel.on("postgres_changes", { event: "*", schema: "public", table }, refresh)
    }
    // Les profils changent à chaque signe de présence : seules les inscriptions comptent ici.
    channel.on("postgres_changes", { event: "INSERT", schema: "public", table: "profiles" }, refresh)
    channel.subscribe()
    return () => {
      clearTimeout(timer)
      supabase.removeChannel(channel)
    }
  }, [])
}

/** Recherche globale : comptes et talents. */
export function useCeoSearch(term) {
  // Virgules, parenthèses et jokers ont un sens dans les filtres PostgREST.
  const clean = term.replace(/[,()%*\\":.]/g, " ").replace(/\s+/g, " ").trim()
  return useQuery({
    queryKey: ["ceo", "search", clean],
    enabled: clean.length >= 2,
    staleTime: 15_000,
    queryFn: async () => {
      const like = `%${clean}%`
      const [users, talents] = await Promise.all([
        supabase.from("profiles").select("id,name,role").ilike("name", like).order("name").limit(5),
        supabase.from("talent_profiles").select("id,first_name,last_name,title").or(`first_name.ilike.${like},last_name.ilike.${like},title.ilike.${like}`).limit(5),
      ])
      if (users.error) throw users.error
      if (talents.error) throw talents.error
      return { users: users.data || [], talents: talents.data || [] }
    },
  })
}
