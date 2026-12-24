import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Loader2, Star } from "lucide-react"
import { toast } from "sonner"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { logAdminAction } from "@/lib/admin"
import { supabase } from "@/lib/supabase"

const PAGE_SIZE = 20
const FILTERS = [["all", "Tous"], ["visible", "Visibles"], ["hidden", "Masqués"], ["low", "1 et 2 étoiles"]]

async function loadReviews(filter, page) {
  let query = supabase.from("reviews")
    .select("id,talent_id,rating,comment,author_name,is_visible,created_at", { count: "exact" })
    .order("created_at", { ascending: false })
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1)
  if (filter === "visible") query = query.eq("is_visible", true)
  if (filter === "hidden") query = query.eq("is_visible", false)
  if (filter === "low") query = query.lte("rating", 2)
  const { data, error, count } = await query
  if (error) throw error
  const ids = [...new Set((data || []).map((review) => review.talent_id).filter(Boolean))]
  const talents = ids.length ? await supabase.from("talent_profiles").select("id,first_name,last_name").in("id", ids) : { data: [] }
  const names = new Map((talents.data || []).map((talent) => [talent.id, [talent.first_name, talent.last_name].filter(Boolean).join(" ")]))
  return { rows: (data || []).map((review) => ({ ...review, talent: names.get(review.talent_id) || "Talent supprimé" })), count: count ?? 0 }
}

export default function AdminReviews() {
  const queryClient = useQueryClient()
  const [filter, setFilter] = useState("all")
  const [page, setPage] = useState(1)
  const { data, isLoading, error, refetch } = useQuery({ queryKey: ["admin-reviews", filter, page], queryFn: () => loadReviews(filter, page) })
  const pages = Math.max(1, Math.ceil((data?.count || 0) / PAGE_SIZE))

  const visibility = useMutation({
    mutationFn: async (review) => {
      const { data: rows, error: updateError } = await supabase.from("reviews").update({ is_visible: !review.is_visible }).eq("id", review.id).select("id")
      if (updateError) throw updateError
      if (!rows?.length) throw new Error("L'avis n'a pas été modifié.")
      await logAdminAction(review.is_visible ? "review.hide" : "review.show", "review", review.id)
    },
    onSuccess: (_, review) => {
      toast.success(review.is_visible ? "Avis masqué." : "Avis visible.")
      queryClient.invalidateQueries({ queryKey: ["admin-reviews"] })
    },
    onError: (updateError) => toast.error(updateError.message || "Impossible de modifier l'avis."),
  })

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filtrer les avis">
        {FILTERS.map(([id, label]) => <Button key={id} size="sm" variant={filter === id ? "default" : "outline"} aria-pressed={filter === id} onClick={() => { setFilter(id); setPage(1) }}>{label}</Button>)}
        <span className="ml-auto text-sm text-muted-foreground">{data?.count ?? 0} avis</span>
      </div>
      <Card><CardContent className="p-0 sm:p-0">
        {isLoading ? <p className="flex justify-center gap-2 p-12 text-sm text-muted-foreground" role="status"><Loader2 className="h-5 w-5 animate-spin" />Chargement…</p>
          : error ? <div role="alert" className="p-8 text-center text-sm">Les avis n'ont pas pu être chargés. <Button variant="link" onClick={() => refetch()}>Réessayer</Button></div>
            : !data.rows.length ? <p className="p-12 text-center text-sm text-muted-foreground">Aucun avis {filter === "all" ? "pour l'instant" : "dans ce filtre"}.</p> : (
              <ul className="divide-y divide-border">{data.rows.map((review) => (
                <li key={review.id} className="flex flex-wrap items-start gap-3 px-5 py-4">
                  <div className="min-w-0 flex-1 basis-60">
                    <p className="font-semibold">{review.talent}</p>
                    <p className="mt-1 flex items-center gap-0.5" role="img" aria-label={`${review.rating} sur 5`}>{[1, 2, 3, 4, 5].map((value) => <Star key={value} className={`h-4 w-4 ${value <= review.rating ? "fill-amber-400 text-amber-500" : "text-muted-foreground/40"}`} />)}</p>
                    <p className="mt-2 whitespace-pre-line text-sm [overflow-wrap:anywhere]">{review.comment || "Sans commentaire"}</p>
                    <p className="mt-1 text-xs text-muted-foreground">{review.author_name || "Client"}, {new Date(review.created_at).toLocaleDateString("fr-FR")}</p>
                  </div>
                  <Badge variant="outline">{review.is_visible ? "Visible" : "Masqué"}</Badge>
                  <Button size="sm" variant="outline" disabled={visibility.isPending} onClick={() => visibility.mutate(review)}>{review.is_visible ? "Masquer" : "Afficher"}</Button>
                </li>
              ))}</ul>
            )}
      </CardContent></Card>
      {pages > 1 && <div className="flex items-center justify-center gap-3 text-sm"><Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage(page - 1)}>Précédent</Button>{page} / {pages}<Button size="sm" variant="outline" disabled={page >= pages} onClick={() => setPage(page + 1)}>Suivant</Button></div>}
    </div>
  )
}
