import { Link, useNavigate } from "react-router-dom"
import { Bell, Search, Users } from "lucide-react"

import { useAuth } from "@/lib/AuthContext"
import { useTalentsQuery } from "@/hooks/queries/useTalentsQuery"
import { useTx } from "../../tx"
import { Empty, ErrorBlock, Screen, SectionHead, Skeletons } from "../../ui"
import { useBadges, useCategories } from "../../lib/data"
import { TalentFeature, TalentStory, TalentTile } from "../../components"

export default function Home() {
  const { tx } = useTx()
  const navigate = useNavigate()
  const { user } = useAuth()
  const { data: badges } = useBadges(user)
  const { data: categories = [] } = useCategories()
  const talentsQuery = useTalentsQuery({ pageSize: 24 })
  const talents = talentsQuery.data?.data || []

  const featured = [...talents].sort((a, b) => Number(b.verified) - Number(a.verified) || Number(b.rating || 0) - Number(a.rating || 0)).slice(0, 6)
  const newest = [...talents].sort((a, b) => new Date(b.created_at) - new Date(a.created_at)).slice(0, 10)
  const available = talents.filter((t) => t.available !== false)
  const firstName = String(user?.name || "").split(" ")[0]

  return (
    <Screen tabs>
      <div className="ka-stack" style={{ gap: 20 }}>
        <div className="ka-between">
          <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
            <span className="ka-logo">KORA</span>
            {firstName && <span className="ka-small">{tx(`Bonjour ${firstName}`, `Hi ${firstName}`)}</span>}
          </div>
          <Link to="/notifications" className="ka-icon-btn" aria-label={tx("Notifications", "Notifications")}>
            <Bell size={20} />
            {badges?.notifications > 0 && <span className="ka-dot" />}
          </Link>
        </div>

        <button type="button" className="ka-search" onClick={() => navigate("/explorer?focus=1")} style={{ textAlign: "left" }}>
          <Search size={18} />
          <span>{tx("Chanteur, DJ, mannequin…", "Singer, DJ, model…")}</span>
        </button>

        {categories.length > 0 && (
          <div className="ka-scroll-x">
            {categories.map((c) => (
              <Link key={c.id} to={`/explorer?cat=${c.id}`} className="ka-chip" style={{ display: "inline-flex", alignItems: "center" }}>{c.name}</Link>
            ))}
          </div>
        )}

        {talentsQuery.isLoading ? (
          <Skeletons count={3} height={160} />
        ) : talentsQuery.isError && !talents.length ? (
          <ErrorBlock error={talentsQuery.error} onRetry={() => talentsQuery.refetch()} />
        ) : talents.length === 0 ? (
          <Empty icon={Users} title={tx("Aucun talent pour l'instant", "No talent yet")} text={tx("Les premiers profils arrivent bientôt.", "The first profiles are coming soon.")} />
        ) : (
          <>
            <SectionHead title={tx("Sélection KORA", "KORA picks")} to="/explorer" />
            <div className="ka-scroll-x">
              {featured.map((t) => <TalentFeature key={t.id} talent={t} />)}
            </div>

            <SectionHead title={tx("Nouveaux talents", "New talent")} to="/explorer?sort=new" />
            <div className="ka-scroll-x" style={{ gap: 14 }}>
              {newest.map((t) => <TalentStory key={t.id} talent={t} />)}
            </div>

            {available.length > 0 && (
              <>
                <SectionHead title={tx("Disponibles maintenant", "Available now")} to="/explorer?dispo=1" />
                <div className="ka-tilegrid">
                  {available.slice(0, 6).map((t) => <TalentTile key={t.id} talent={t} />)}
                </div>
              </>
            )}
          </>
        )}
      </div>
    </Screen>
  )
}
