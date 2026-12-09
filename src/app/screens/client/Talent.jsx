import { useMemo, useState } from "react"
import { Link, useNavigate, useParams } from "react-router-dom"
import { toast } from "sonner"
import { BadgeCheck, Banknote, Building2, CalendarCheck, Grid3X3, Heart, MapPin, MoreHorizontal, Play, Share2, Star, Tag, Video } from "lucide-react"

import { useAuth } from "@/lib/AuthContext"
import { createDirectConversation } from "@/lib/messaging"
import { getVisibleDailyRate } from "@/lib/talentRate"
import { buildTalentShareUrl } from "@/lib/talentShare"
import { formatMoney, talentName, useTx } from "../../tx"
import { Avatar, Empty, ErrorBlock, Loading, Screen, Sheet, TopBar } from "../../ui"
import { setFavorite, useFavoriteIds, useTalentDetail } from "../../lib/data"
import { useTalentsQuery } from "@/hooks/queries/useTalentsQuery"
import { TalentTile } from "../../components"
import { linkAppName, openExternal } from "../../lib/links"
import { ReportTalent, TalentReviewsTab } from "./TalentExtras"

function isVideo(item) {
  return item.type === "video" || String(item.mime_type || "").startsWith("video/")
}

export default function TalentScreen() {
  const { id } = useParams()
  const { tx, language } = useTx()
  const navigate = useNavigate()
  const { user } = useAuth()
  const userId = user?.authId
  const isClient = user?.role === "client"
  const { data, isLoading, isError, error, refetch } = useTalentDetail(id)
  const favorites = useFavoriteIds(isClient ? userId : null)
  const [tab, setTab] = useState("photos")
  const [viewer, setViewer] = useState(null)
  const [more, setMore] = useState(false)
  const [bioOpen, setBioOpen] = useState(false)
  const [contacting, setContacting] = useState(false)
  const [favBusy, setFavBusy] = useState(false)

  const media = useMemo(() => (data?.portfolio || []).filter((p) => p.type !== "link" && p.url), [data])
  const photos = media.filter((m) => !isVideo(m))
  const videos = media.filter(isVideo)
  const links = (data?.portfolio || []).filter((p) => p.type === "link" && p.url)

  const similarQuery = useTalentsQuery({ pageSize: 8, categoryId: data?.talent?.category_id || null, enabled: Boolean(data?.talent?.category_id) })
  const similar = (similarQuery.data?.data || []).filter((t) => t.id !== id).slice(0, 4)

  if (isLoading) return <Loading />
  if (isError || !data) return <Screen><TopBar /><ErrorBlock error={error} onRetry={refetch} /></Screen>

  const { talent, skills, manager } = data
  const name = talentName(talent)
  const isOwn = user?.role === "manager" && talent.managed_by === userId
  const liked = (favorites.data || []).includes(talent.id)
  const rate = getVisibleDailyRate(talent)
  const rating = Number(talent.rating || 0)

  const toggleFavorite = async () => {
    if (favBusy) return
    setFavBusy(true)
    try {
      await setFavorite(userId, talent.id, !liked)
      await favorites.refetch()
    } catch (err) {
      toast.error(err?.message || tx("Action impossible", "Could not update"))
    } finally {
      setFavBusy(false)
    }
  }

  const contact = async () => {
    if (!manager?.id) { toast.error(tx("Le manager de ce talent n'est pas disponible.", "This talent's manager is unavailable.")); return }
    setContacting(true)
    try {
      const conversationId = await createDirectConversation(manager.id, talent.id)
      navigate(`/messages?conversation=${encodeURIComponent(conversationId)}`)
    } catch (err) {
      toast.error(err?.message || tx("Impossible d'ouvrir la conversation", "Could not open the chat"))
    } finally {
      setContacting(false)
    }
  }

  const share = async () => {
    const url = buildTalentShareUrl(talent.id)
    try {
      if (navigator.share) await navigator.share({ title: `${name} — KORA`, url })
      else { await navigator.clipboard.writeText(url); toast.success(tx("Lien copié", "Link copied")) }
    } catch (err) {
      if (err?.name !== "AbortError") toast.error(tx("Partage impossible", "Could not share"))
    }
  }

  const grid = tab === "videos" ? videos : photos

  return (
    <Screen flush>
      <div className="ka-pad">
        <TopBar title={<span className="ka-row" style={{ gap: 6 }}>{name}{talent.verified && <BadgeCheck size={16} className="ka-ic-gold" aria-label={tx("Vérifié", "Verified")} />}</span>}>
          {isClient && (
            <button type="button" className="ka-icon-btn bare" onClick={toggleFavorite} aria-pressed={liked} aria-label={liked ? tx("Retirer des favoris", "Remove from favourites") : tx("Ajouter aux favoris", "Add to favourites")}>
              <Heart size={22} className={liked ? "ka-ic-gold" : undefined} fill={liked ? "currentColor" : "none"} />
            </button>
          )}
          <button type="button" className="ka-icon-btn bare" onClick={() => setMore(true)} aria-label={tx("Plus d'options", "More options")}><MoreHorizontal size={22} /></button>
        </TopBar>

        {talent.cover_url && <div className="ka-cover" style={{ marginTop: 0 }}><img src={talent.cover_url} alt="" /></div>}
        <div className="ka-row" style={{ gap: 20, marginTop: talent.cover_url ? -48 : 4, position: "relative" }}>
          <Avatar src={talent.avatar_url} name={name} size={88} ring />
          <div className="ka-grow" style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0,1fr))", textAlign: "center" }}>
            <div><b style={{ fontFamily: "Sora, Inter, sans-serif", fontSize: 20, display: "block" }}>{Number(talent.completed_projects || 0)}</b><span className="ka-small">{tx("Prestations", "Bookings")}</span></div>
            <div><b style={{ fontFamily: "Sora, Inter, sans-serif", fontSize: 20, display: "block" }}>{Number(talent.reviews_count || 0)}</b><span className="ka-small">{tx("Avis", "Reviews")}</span></div>
            <div><b style={{ fontFamily: "Sora, Inter, sans-serif", fontSize: 20, display: "block" }}>{rating > 0 ? rating.toFixed(1).replace(".", ",") : "—"}</b><span className="ka-small">{tx("Note", "Rating")}</span></div>
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 4, marginTop: 12 }}>
          <span className="ka-h2">{name}</span>
          <span className="ka-sub">{[talent.categories?.name, talent.title].filter(Boolean).join(" · ")}</span>
          {talent.bio && (
            <button type="button" onClick={() => setBioOpen((v) => !v)} style={{ background: "none", border: 0, padding: 0, marginTop: 4, textAlign: "left", color: "var(--ka-soft)", fontSize: 15, lineHeight: 1.45 }} className={bioOpen ? "" : "ka-clamp2"}>{talent.bio}</button>
          )}
          <span className="ka-small">
            {[talent.city, talent.countries?.name].filter(Boolean).join(", ")}
            {manager?.name ? ` · ${tx("Géré par", "Managed by")} ${manager.name}` : ""}
          </span>
          <span className="ka-small" style={{ color: talent.available === false ? "var(--ka-red)" : "var(--ka-green)" }}>
            {talent.available === false ? tx("Indisponible pour le moment", "Not available right now") : tx("Disponible", "Available")}
            {" · "}<span style={{ color: "var(--ka-soft)" }}>{rate != null ? `${tx("Cachet", "Fee")} ${formatMoney(rate, talent.currency, language)}` : tx("Cachet sur demande", "Fee on request")}</span>
          </span>
        </div>

        {(skills.length > 0 || links.length > 0) && (
          <div className="ka-scroll-x" style={{ marginTop: 10, gap: 6 }}>
            {links.map((l) => (
              <button key={l.id} type="button" className="ka-tag" onClick={() => openExternal(l.url)}>{linkAppName(l.url)}</button>
            ))}
            {skills.map((s) => <span key={s} className="ka-tag" style={{ color: "var(--ka-muted)" }}>{s}</span>)}
          </div>
        )}

        <div className="ka-actions" style={{ margin: "14px 0" }}>
          {isOwn ? (
            <Link to={`/manager/talents/${talent.id}/modifier`} className="ka-btn sm main">{tx("Modifier le profil", "Edit profile")}</Link>
          ) : isClient ? (
            <>
              {talent.available === false
                ? <button type="button" className="ka-btn sm main" disabled>{tx("Indisponible", "Unavailable")}</button>
                : <Link to={`/talent/${talent.id}/demande`} className="ka-btn sm main">{tx("Réserver", "Book")}</Link>}
              <button type="button" className="ka-btn sm ghost" onClick={contact} disabled={contacting}>{tx("Message", "Message")}</button>
            </>
          ) : null}
          <button type="button" className="ka-btn sm ghost" style={{ flex: "0 0 44px", padding: 0 }} onClick={share} aria-label={tx("Partager", "Share")}><Share2 size={18} /></button>
        </div>
      </div>

      <div role="tablist" style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0,1fr))", borderBottom: ".5px solid var(--ka-line)" }}>
        {[["photos", Grid3X3, tx("Photos", "Photos")], ["videos", Video, tx("Vidéos", "Videos")], ["avis", Star, tx("Avis", "Reviews")]].map(([key, Icon, label]) => (
          <button key={key} type="button" role="tab" aria-selected={tab === key} aria-label={label} onClick={() => setTab(key)}
            style={{ height: 46, background: "none", border: 0, borderBottom: `2px solid ${tab === key ? "var(--ka-text)" : "transparent"}`, color: tab === key ? "var(--ka-text)" : "var(--ka-muted)", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <Icon size={20} />
          </button>
        ))}
      </div>

      {tab === "avis" ? (
        <div className="ka-pad" style={{ paddingTop: 16, paddingBottom: 24 }}><TalentReviewsTab talentId={talent.id} /></div>
      ) : grid.length === 0 ? (
        <Empty icon={tab === "videos" ? Video : Grid3X3} title={tab === "videos" ? tx("Pas encore de vidéo", "No videos yet") : tx("Pas encore de photo", "No photos yet")} />
      ) : (
        <div className="ka-grid3" style={{ marginTop: 2 }}>
          {grid.map((m) => (
            <button key={m.id} type="button" onClick={() => setViewer(m)} aria-label={m.title || tx("Voir le média", "Open media")}>
              {isVideo(m) ? (
                <>
                  <video src={m.url} muted playsInline preload="metadata" />
                  <Play size={16} fill="#fff" color="#fff" style={{ position: "absolute", top: 8, right: 8 }} />
                </>
              ) : (
                <img src={m.url} alt={m.title || ""} loading="lazy" />
              )}
            </button>
          ))}
        </div>
      )}

      {tab !== "avis" && (
        <div className="ka-pad ka-stack" style={{ paddingTop: 20, paddingBottom: 28 }}>
          <div className="ka-card ka-infolist">
            <h2 className="ka-h2" style={{ fontSize: 17, marginBottom: 4 }}>{tx("À propos", "About")}</h2>
            {talent.categories?.name && <div><Tag size={18} /><span className="ka-grow">{talent.categories.name}</span></div>}
            {(talent.city || talent.countries?.name) && <div><MapPin size={18} /><span className="ka-grow">{[talent.city, talent.countries?.name].filter(Boolean).join(", ")}</span></div>}
            <div><Banknote size={18} /><span className="ka-grow">{rate != null ? `${formatMoney(rate, talent.currency, language)} / ${tx("jour", "day")}` : tx("Cachet sur demande", "Fee on request")}</span></div>
            <div><CalendarCheck size={18} /><span className="ka-grow" style={{ color: talent.available === false ? "var(--ka-red)" : "var(--ka-green)" }}>{talent.available === false ? tx("Indisponible pour le moment", "Not available right now") : tx("Disponible pour de nouveaux projets", "Available for new projects")}</span></div>
            {manager?.name && <div><Building2 size={18} /><span className="ka-grow">{tx("Géré par", "Managed by")} {manager.name}</span></div>}
          </div>
          {similar.length > 0 && (
            <>
              <h2 className="ka-h2" style={{ fontSize: 17 }}>{tx("Talents similaires", "Similar talent")}</h2>
              <div className="ka-tilegrid">{similar.map((t) => <TalentTile key={t.id} talent={t} />)}</div>
            </>
          )}
        </div>
      )}

      <Sheet open={Boolean(viewer)} onClose={() => setViewer(null)} title={viewer?.title || name}>
        {viewer && (isVideo(viewer)
          ? <video src={viewer.url} controls playsInline autoPlay style={{ width: "100%", borderRadius: 16, maxHeight: "70svh", background: "#000" }} />
          : <img src={viewer.url} alt={viewer.title || ""} style={{ width: "100%", borderRadius: 16, maxHeight: "70svh", objectFit: "contain" }} />)}
        {viewer?.description && <p className="ka-sub" style={{ marginTop: 12 }}>{viewer.description}</p>}
      </Sheet>

      <Sheet open={more} onClose={() => setMore(false)} title={tx("Options", "Options")}>
        <div className="ka-stack">
          <button type="button" className="ka-btn ghost block" onClick={() => { setMore(false); share() }}>{tx("Partager le profil", "Share profile")}</button>
          {!isOwn && <ReportTalent talentId={talent.id} onDone={() => setMore(false)} />}
        </div>
      </Sheet>
    </Screen>
  )
}
