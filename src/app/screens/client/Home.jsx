import { Link, useNavigate } from "react-router-dom"
import { Bell, CalendarClock, ChevronRight, Search, Users } from "lucide-react"

import { useAuth } from "@/lib/AuthContext"
import { useTalentsQuery } from "@/hooks/queries/useTalentsQuery"
import { useRequestsQuery } from "@/hooks/queries/useRequestsQuery"
import { useTx } from "../../tx"
import { Empty, ErrorBlock, Screen, SectionHead, Skeletons } from "../../ui"
import { useBadges, useCategories } from "../../lib/data"
import { categoryIcon, TalentFeature, TalentStory, TalentTile } from "../../components"

function todayLabel(language) {
  return new Date().toLocaleDateString(language === "en" ? "en-GB" : "fr-FR", { weekday: "long", day: "numeric", month: "long" })
}

function greeting(tx) {
  const h = new Date().getHours()
  if (h < 12) return tx("Bonjour", "Good morning")
  if (h < 18) return tx("Bon après-midi", "Good afternoon")
  return tx("Bonsoir", "Good evening")
}

export default function Home() {
  const { tx, language } = useTx()
  const navigate = useNavigate()
  const { user } = useAuth()
  const { data: badges } = useBadges(user)
  const { data: categories = [] } = useCategories()
  const talentsQuery = useTalentsQuery({ pageSize: 24 })
  const talents = talentsQuery.data?.data || []
  const requests = useRequestsQuery({ userId: user?.authId, role: "client", pageSize: 20 })
  const ongoing = (requests.data?.data || []).filter((r) => ["pending", "open", "accepted"].includes(String(r.status).toLowerCase()))

  const featured = [...talents].sort((a, b) => Number(b.verified) - Number(a.verified) || Number(b.rating || 0) - Number(a.rating || 0)).slice(0, 6)
  const newest = [...talents].sort((a, b) => new Date(b.created_at) - new Date(a.created_at)).slice(0, 10)
  const available = talents.filter((t) => t.available !== false)
  const firstName = String(user?.name || "").split(" ")[0]

  return (
    <Screen tabs>
      <div className="ka-stack" style={{ gap: 28 }}>
        <header className="ka-header">
          <div className="ka-welcome">
            <span className="ka-overline">{todayLabel(language)}</span>
            <h1 className="ka-h1">{greeting(tx)}{firstName ? ` ${firstName}` : ""}</h1>
          </div>
          <div className="ka-header-actions">
            <Link to="/notifications" className="ka-icon-btn" aria-label={tx("Notifications", "Notifications")}>
              <Bell size={20} />
              {badges?.notifications > 0 && <span className="ka-dot" />}
            </Link>
          </div>
        </header>

        <button type="button" className="ka-search" onClick={() => navigate("/explorer?focus=1")} style={{ textAlign: "left" }}>
          <Search size={18} />
          <span>{tx("Chanteur, DJ, mannequin…", "Singer, DJ, model…")}</span>
        </button>

        {ongoing.length > 0 && (
          <Link to="/reservations" className="ka-card tap ka-row" style={{ marginTop: -12 }}>
            <span className="ka-cat-icon"><CalendarClock size={20} /></span>
            <span className="ka-grow" style={{ display: "flex", flexDirection: "column", gap: 2 }}>
              <span style={{ fontWeight: 600 }}>{tx(`${ongoing.length} réservation${ongoing.length > 1 ? "s" : ""} en cours`, `${ongoing.length} booking${ongoing.length > 1 ? "s" : ""} in progress`)}</span>
              <span className="ka-small">{tx("Suis les réponses des managers", "Track the managers' replies")}</span>
            </span>
            <ChevronRight size={18} className="ka-ic-dim" />
          </Link>
        )}

        {categories.length > 0 && (
          <>
            <SectionHead title={tx("Catégories", "Categories")} to="/explorer" />
            <div className="ka-catgrid">
              {categories.slice(0, 6).map((c) => {
                const Icon = categoryIcon(c.name)
                return (
                  <Link key={c.id} to={`/explorer?cat=${c.id}`} className="ka-cat ka-press">
                    <span className="ka-cat-icon"><Icon size={20} /></span>
                    <span>{c.name}</span>
                  </Link>
                )
              })}
            </div>
          </>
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
            <div className="ka-scroll-x" style={{ gap: 16 }}>
              {newest.map((t) => <TalentStory key={t.id} talent={t} />)}
            </div>
          </>
        )}

        {available.length > 0 && (
          <>
            <SectionHead title={tx("Disponibles maintenant", "Available now")} to="/explorer?dispo=1" />
            <div className="ka-tilegrid">
              {available.slice(0, 6).map((t) => <TalentTile key={t.id} talent={t} />)}
            </div>
          </>
        )}
      </div>
    </Screen>
  )
}
