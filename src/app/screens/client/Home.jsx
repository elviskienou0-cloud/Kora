import { Link, useNavigate } from "react-router-dom"
import { Bell, CalendarClock, ChevronRight, Search, Users } from "lucide-react"

import { useAuth } from "@/lib/AuthContext"
import { useTalentsQuery } from "@/hooks/queries/useTalentsQuery"
import { useRequestsQuery } from "@/hooks/queries/useRequestsQuery"
import { useTx } from "../../tx"
import { CountUp, Empty, ErrorBlock, Screen, SectionHead, Skeletons } from "../../ui"
import { useBadges, useCategories } from "../../lib/data"
import { categoryIcon, TalentFeature, TalentStory, TalentTile } from "../../components"

function greeting(tx) {
  const h = new Date().getHours()
  if (h < 12) return tx("Bonjour", "Good morning")
  if (h < 18) return tx("Bon après-midi", "Good afternoon")
  return tx("Bonsoir", "Good evening")
}

export default function Home() {
  const { tx } = useTx()
  const navigate = useNavigate()
  const { user } = useAuth()
  const { data: badges } = useBadges(user)
  const { data: categories = [] } = useCategories()
  const talentsQuery = useTalentsQuery({ pageSize: 24 })
  const talents = talentsQuery.data?.data || []
  const total = Math.max(Number(talentsQuery.data?.count || 0), talents.length)
  const requests = useRequestsQuery({ userId: user?.authId, role: "client", pageSize: 20 })
  const ongoing = (requests.data?.data || []).filter((r) => ["pending", "open", "accepted"].includes(String(r.status).toLowerCase()))

  const featured = [...talents].sort((a, b) => Number(b.verified) - Number(a.verified) || Number(b.rating || 0) - Number(a.rating || 0)).slice(0, 6)
  const newest = [...talents].sort((a, b) => new Date(b.created_at) - new Date(a.created_at)).slice(0, 10)
  const available = talents.filter((t) => t.available !== false)
  const verified = talents.filter((t) => t.verified).length
  const firstName = String(user?.name || "").split(" ")[0]

  return (
    <Screen tabs>
      <div className="ka-stack ka-stagger" style={{ gap: 20 }}>
        <div className="ka-between">
          <span className="ka-logo">KORA</span>
          <Link to="/notifications" className="ka-icon-btn ka-press" aria-label={tx("Notifications", "Notifications")}>
            <Bell size={20} />
            {badges?.notifications > 0 && <span className="ka-dot" />}
          </Link>
        </div>

        <div className="ka-welcome">
          <span className="ka-aurora" aria-hidden="true" />
          <span className="ka-deco" aria-hidden="true" />
          <span className="ka-small">{greeting(tx)}{firstName ? ` ${firstName}` : ""}</span>
          <h1 className="ka-h1" style={{ fontSize: 24, maxWidth: "85%" }}>{tx("Quel talent cherches-tu aujourd'hui ?", "Which talent are you looking for today?")}</h1>
          <button type="button" className="ka-search ka-press" onClick={() => navigate("/explorer?focus=1")} style={{ textAlign: "left", marginTop: 6, background: "var(--ka-surface)" }}>
            <Search size={18} />
            <span>{tx("Chanteur, DJ, mannequin…", "Singer, DJ, model…")}</span>
          </button>
        </div>

        {ongoing.length > 0 && (
          <Link to="/reservations" className="ka-card tap ka-row ka-press">
            <span className="ka-cat-icon"><CalendarClock size={20} /></span>
            <span className="ka-grow" style={{ display: "flex", flexDirection: "column", gap: 2 }}>
              <span style={{ fontWeight: 600 }}>{tx(`${ongoing.length} réservation${ongoing.length > 1 ? "s" : ""} en cours`, `${ongoing.length} booking${ongoing.length > 1 ? "s" : ""} in progress`)}</span>
              <span className="ka-small">{tx("Suis les réponses des managers", "Track the managers' replies")}</span>
            </span>
            <ChevronRight size={18} className="ka-ic-dim" />
          </Link>
        )}

        {total > 0 && (
          <div className="ka-stats">
            <div className="ka-stat"><b className="ka-gold"><CountUp value={total} /></b><span className="ka-small">{tx("Talents", "Talents")}</span></div>
            <div className="ka-stat"><b><CountUp value={verified} /></b><span className="ka-small">{tx("Vérifiés", "Verified")}</span></div>
            <div className="ka-stat"><b><CountUp value={categories.length} /></b><span className="ka-small">{tx("Catégories", "Categories")}</span></div>
          </div>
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
            <div className="ka-scroll-x" style={{ gap: 14 }}>
              {newest.map((t) => <TalentStory key={t.id} talent={t} />)}
            </div>
          </>
        )}

        <div className="ka-card">
          <h2 className="ka-h2" style={{ fontSize: 17, marginBottom: 12 }}>{tx("Réserver en 3 étapes", "Book in 3 steps")}</h2>
          <div className="ka-steps3">
            {[[tx("Choisis un talent", "Pick a talent"), tx("Regarde son portfolio, sa note et ses avis.", "Check their portfolio, rating and reviews.")],
              [tx("Décris ton projet", "Describe your project"), tx("Date, lieu, budget : 4 écrans, une minute.", "Date, place, budget: 4 screens, one minute.")],
              [tx("Échange avec le manager", "Talk with the manager"), tx("Il accepte, vous discutez dans l'app.", "They accept, you chat in the app.")]].map(([a, b], i) => (
              <div key={a} className="ka-step3"><b>{i + 1}</b><span style={{ display: "flex", flexDirection: "column", gap: 2 }}><span style={{ fontWeight: 600, fontSize: 14 }}>{a}</span><span className="ka-small">{b}</span></span></div>
            ))}
          </div>
        </div>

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
