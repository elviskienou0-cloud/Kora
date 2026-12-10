import { useEffect } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"

import { supabase } from "@/lib/supabase"
import { resolveTalentProfileMedia, resolveTalentProfileMediaBatch } from "@/lib/talentMedia"
import { resolvePortfolioUrls } from "@/lib/talentPortfolio"

export function useCategories() {
  return useQuery({
    queryKey: ["app", "categories"],
    staleTime: 10 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.from("categories").select("id, slug, name").order("name")
      if (error) throw error
      return data || []
    },
  })
}

export function useMySubscription(enabled = true) {
  return useQuery({
    queryKey: ["app", "subscription"],
    enabled,
    staleTime: 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_my_subscription")
      if (error) throw error
      return data?.[0] || null
    },
  })
}

export function useTalentDetail(id) {
  return useQuery({
    queryKey: ["app", "talent", id],
    enabled: Boolean(id),
    staleTime: 60_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("talent_profiles")
        .select(`
          id, first_name, last_name, title, bio, category_id, city, daily_rate, show_daily_rate, currency,
          rating, reviews_count, completed_projects, verified, available, avatar_url, cover_url,
          status, is_visible, managed_by, created_at,
          categories ( id, slug, name ), countries ( id, code, name ),
          talent_profile_skills ( skill_id, skills ( id, name ) )
        `)
        .eq("id", id)
        .maybeSingle()
      if (error) throw error
      if (!data) throw new Error("Ce talent n'est pas disponible.")
      const [talent, portfolioResult, managerResult] = await Promise.all([
        resolveTalentProfileMedia(data),
        supabase
          .from("portfolio_items")
          .select("id, talent_id, title, description, type, url, storage_path, mime_type, created_at")
          .eq("talent_id", id)
          .order("created_at", { ascending: true }),
        supabase.rpc("get_talent_manager_profile", { p_talent_id: id }),
      ])
      if (portfolioResult.error) throw portfolioResult.error
      const portfolio = await resolvePortfolioUrls(portfolioResult.data || [])
      return {
        talent,
        skills: (data.talent_profile_skills || []).map((s) => s.skills?.name).filter(Boolean),
        portfolio,
        manager: managerResult.error ? null : managerResult.data?.[0] || null,
      }
    },
  })
}

/** Talents par identifiants (pour afficher noms et photos dans les listes). */
export function useTalentsByIds(ids = []) {
  const clean = [...new Set(ids.filter(Boolean))].sort()
  return useQuery({
    queryKey: ["app", "talents-by-id", clean],
    enabled: clean.length > 0,
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("talent_profiles")
        .select("id, first_name, last_name, avatar_url, city, categories ( name )")
        .in("id", clean)
      if (error) throw error
      const rows = await resolveTalentProfileMediaBatch(data || [])
      return Object.fromEntries(rows.map((t) => [t.id, t]))
    },
  })
}

export function useProfilesByIds(ids = []) {
  const clean = [...new Set(ids.filter(Boolean))].sort()
  return useQuery({
    queryKey: ["app", "profiles-by-id", clean],
    enabled: clean.length > 0,
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.from("profiles").select("id, name, avatar, role").in("id", clean)
      if (error) throw error
      return Object.fromEntries((data || []).map((p) => [p.id, p]))
    },
  })
}

export function useFavoriteIds(userId) {
  return useQuery({
    queryKey: ["app", "favorites", userId],
    enabled: Boolean(userId),
    queryFn: async () => {
      const { data, error } = await supabase.from("favorites").select("talent_id").eq("client_id", userId)
      if (error) throw error
      return (data || []).map((r) => r.talent_id)
    },
  })
}

export async function setFavorite(userId, talentId, on) {
  if (on) {
    const { error } = await supabase.from("favorites").insert({ client_id: userId, talent_id: talentId })
    if (error && error.code !== "23505") throw error
  } else {
    const { error } = await supabase.from("favorites").delete().eq("client_id", userId).eq("talent_id", talentId)
    if (error) throw error
  }
}

export function useMyTalents(managerId) {
  return useQuery({
    queryKey: ["app", "my-talents", managerId],
    enabled: Boolean(managerId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("talent_profiles")
        .select(`
          id, first_name, last_name, title, bio, status, is_visible, currency, daily_rate, show_daily_rate,
          rating, reviews_count, completed_projects, created_at, verified, available, managed_by,
          avatar_url, cover_url, city, categories ( id, slug, name ), countries ( id, code, name )
        `)
        .eq("managed_by", managerId)
        .order("created_at", { ascending: false })
      if (error) throw error
      return resolveTalentProfileMediaBatch(data || [])
    },
  })
}

/** Nombre de messages non lus et de demandes en attente, pour les pastilles des onglets. */
export function useBadges(user) {
  const userId = user?.authId
  const isManager = user?.role === "manager"
  return useQuery({
    queryKey: ["app", "badges", userId, isManager],
    enabled: Boolean(userId),
    staleTime: 15_000,
    queryFn: async () => {
      const { data: parts } = await supabase.from("conversation_participants").select("conversation_id").eq("user_id", userId)
      const ids = (parts || []).map((p) => p.conversation_id)
      let messages = 0
      if (ids.length) {
        const { count } = await supabase
          .from("messages")
          .select("id", { count: "exact", head: true })
          .in("conversation_id", ids)
          .neq("sender_id", userId)
          .is("read_at", null)
        messages = count || 0
      }
      let requests = 0
      if (isManager) {
        const { count } = await supabase
          .from("requests")
          .select("id", { count: "exact", head: true })
          .eq("manager_id", userId)
          .in("status", ["pending", "open"])
        requests = count || 0
      }
      const { count: notifications } = await supabase
        .from("notifications")
        .select("id", { count: "exact", head: true })
        .eq("user_id", userId)
        .eq("is_read", false)
      return { messages, requests, notifications: notifications || 0 }
    },
  })
}

/** Garde listes et pastilles à jour quand un message, une demande ou une notification arrive. */
export function useAppRealtime(userId) {
  const queryClient = useQueryClient()
  useEffect(() => {
    if (!userId) return undefined
    const refresh = (keys) => keys.forEach((queryKey) => queryClient.invalidateQueries({ queryKey }))
    // Accusé « distribué » : les messages reçus sont marqués dès que l'app est ouverte et visible.
    let pending = null
    const markDelivered = () => {
      if (pending || document.visibilityState !== "visible") return
      pending = setTimeout(() => {
        pending = null
        supabase.rpc("mark_messages_delivered").then(() => {}, () => {})
      }, 800)
    }
    markDelivered()
    document.addEventListener("visibilitychange", markDelivered)
    const channel = supabase
      .channel(`kora-app-${userId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "messages" }, (payload) => {
        if (payload.eventType === "INSERT" && payload.new?.sender_id !== userId) markDelivered()
        refresh([["messages"], ["conversations"], ["app", "badges"]])
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "requests" }, () =>
        refresh([["requests"], ["app", "badges"], ["app", "request"]]))
      .on("postgres_changes", { event: "*", schema: "public", table: "notifications", filter: `user_id=eq.${userId}` }, () =>
        refresh([["notifications"], ["app", "badges"]]))
      .subscribe()
    return () => {
      clearTimeout(pending)
      document.removeEventListener("visibilitychange", markDelivered)
      supabase.removeChannel(channel)
    }
  }, [userId, queryClient])
}
