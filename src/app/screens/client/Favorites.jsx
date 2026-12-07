import { Link } from "react-router-dom"
import { useQuery } from "@tanstack/react-query"
import { Heart } from "lucide-react"

import { useAuth } from "@/lib/AuthContext"
import { supabase } from "@/lib/supabase"
import { resolveTalentProfileMediaBatch } from "@/lib/talentMedia"
import { useTx } from "../../tx"
import { Empty, ErrorBlock, Screen, Skeletons, TopBar } from "../../ui"
import { TalentTile } from "../../components"

export default function Favorites() {
  const { tx } = useTx()
  const { user } = useAuth()
  const query = useQuery({
    queryKey: ["app", "favorites-list", user?.authId],
    enabled: Boolean(user?.authId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("favorites")
        .select("talent_id, created_at")
        .eq("client_id", user.authId)
        .order("created_at", { ascending: false })
      if (error) throw error
      const ids = (data || []).map((r) => r.talent_id)
      if (!ids.length) return []
      const res = await supabase
        .from("talent_profiles")
        .select("id, first_name, last_name, title, avatar_url, cover_url, city, rating, verified, available, categories ( name )")
        .in("id", ids)
      if (res.error) throw res.error
      const byId = new Map((res.data || []).map((t) => [t.id, t]))
      return resolveTalentProfileMediaBatch(ids.map((id) => byId.get(id)).filter(Boolean))
    },
  })
  const rows = query.data || []
  return (
    <Screen>
      <TopBar title={tx("Favoris", "Favourites")} />
      {query.isLoading ? <Skeletons count={2} height={200} />
        : query.isError ? <ErrorBlock error={query.error} onRetry={() => query.refetch()} />
        : rows.length === 0 ? (
          <Empty icon={Heart} title={tx("Aucun favori", "No favourites")} text={tx("Touche le cœur sur un profil pour le retrouver ici.", "Tap the heart on a profile to keep it here.")}
            action={<Link to="/explorer" className="ka-btn sm">{tx("Explorer", "Explore")}</Link>} />
        ) : (
          <div className="ka-tilegrid ka-stagger">{rows.map((t) => <TalentTile key={t.id} talent={t} />)}</div>
        )}
    </Screen>
  )
}
