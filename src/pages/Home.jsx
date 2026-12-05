import { useEffect, useState } from "react"
import { getVisibleDailyRate, rateOnRequestLabel } from "@/lib/talentRate.js"
import { useNavigate } from "react-router-dom"
import { motion } from "framer-motion"
import {
  Users,
  Briefcase,
  Star,
  TrendingUp,
  MessageCircle,
  Hand as HandWaving,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { useAuth } from "@/lib/AuthContext"
import { supabase } from "@/lib/supabase"
import { cn, formatCurrency } from "@/lib/utils"
import { toast } from "sonner"
import { useKoraStats } from "@/lib/useKoraStats"
import { useI18n } from "@/i18n/kora-i18n.jsx"
import { resolveTalentProfileMediaBatch } from "@/lib/talentMedia"
import { Chip, ChipRow, EmptyBlock, ListGroup, ListRow, SectionHead, StatStrip, StatusPill, TalentTile } from "@/components/kora/mobile.jsx"
import { FileText, Search, Globe2 } from "lucide-react"

const fadeInUp = {
  hidden: { opacity: 0, y: 24 },
  visible: (i = 0) => ({ opacity: 1, y: 0, transition: { delay: i * 0.06, duration: 0.5 } }),
}
const stagger = { hidden: {}, visible: { transition: { staggerChildren: 0.08 } } }

function initialsOf(firstName, lastName) {
  return `${firstName?.[0] || ""}${lastName?.[0] || ""}`.toUpperCase() || "T"
}

function timeAgo(dateString, language) {
  const diffMs = Date.now() - new Date(dateString).getTime()
  const minutes = Math.floor(diffMs / 60000)
  if (minutes < 1) return language === "en" ? "just now" : "à l'instant"
  if (minutes < 60) return language === "en" ? `${minutes} min ago` : `il y a ${minutes} min`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return language === "en" ? `${hours}h ago` : `il y a ${hours}h`
  const days = Math.floor(hours / 24)
  if (days === 1) return language === "en" ? "yesterday" : "hier"
  return language === "en" ? `${days}d ago` : `il y a ${days}j`
}

function activityIcon(action = "") {
  const a = action.toLowerCase()
  if (a.includes("message")) return { Icon: MessageCircle, bg: "bg-blue-500/15", color: "text-blue-600" }
  if (a.includes("payment") || a.includes("paiement")) return { Icon: TrendingUp, bg: "bg-emerald-500/15", color: "text-emerald-600" }
  if (a.includes("talent")) return { Icon: Users, bg: "bg-violet-500/15", color: "text-violet-600" }
  if (a.includes("review") || a.includes("avis")) return { Icon: Star, bg: "bg-amber-500/15", color: "text-amber-600" }
  return { Icon: CheckCircle2Icon, bg: "bg-emerald-500/15", color: "text-emerald-600" }
}

export default function Home() {
  const navigate = useNavigate()
  const { user, isAuthenticated, isLoading } = useAuth()
  const { t, language } = useI18n()
  const [recommended, setRecommended] = useState([])
  const [loadingRecommended, setLoadingRecommended] = useState(true)
  const [favoriteIds, setFavoriteIds] = useState(() => new Set())
  const [favoritePending, setFavoritePending] = useState(() => new Set())

  useEffect(() => {
    if (!isLoading && !isAuthenticated) navigate("/login", { replace: true })
  }, [isLoading, isAuthenticated, navigate])

  useEffect(() => {
    let mounted = true

    async function loadRecommended() {
      setLoadingRecommended(true)
      try {
        const { data, error } = await supabase
          .from("talent_profiles")
          .select(`
            id, first_name, last_name, title, bio, daily_rate, show_daily_rate,
            rating, reviews_count, completed_projects, verified, avatar_url, city,
            categories ( slug, name ),
            countries ( name ),
            talent_profile_skills ( skills ( name ) )
          `)
          .eq("status", "published")
          .eq("is_visible", true)
          .order("rating", { ascending: false })
          .limit(8)

        if (error) throw error
        const withMedia = await resolveTalentProfileMediaBatch(data || [])
        if (!mounted) return
        setRecommended(
          withMedia.map((t) => ({
            id: t.id,
            name: `${t.first_name} ${t.last_name}`.trim(),
            role: t.title || "",
            country: t.countries?.name || "",
            avatar: initialsOf(t.first_name, t.last_name),
            price: getVisibleDailyRate(t),
            rating: Number(t.rating || 0),
            reviews: t.reviews_count || 0,
            completed: t.completed_projects || 0,
            verified: !!t.verified,
            skills: (t.talent_profile_skills || []).map((row) => row.skills?.name).filter(Boolean),
            bio: t.bio || "",
            category: t.categories?.slug || "",
            avatarUrl: t.avatar_url || null,
            city: t.city || "",
          }))
        )

        if (user?.role === "client" && user.authId) {
          const { data: favoriteRows, error: favoriteError } = await supabase
            .from("favorites")
            .select("talent_id")
            .eq("client_id", user.authId)
          if (!mounted) return
          if (favoriteError) {
            console.error("Erreur chargement favoris :", favoriteError.message)
            setFavoriteIds(new Set())
          } else {
            setFavoriteIds(new Set((favoriteRows || []).map((row) => row.talent_id)))
          }
        } else {
          setFavoriteIds(new Set())
        }
      } catch (error) {
        if (!mounted) return
        console.error("Erreur chargement accueil :", error)
        setRecommended([])
        setFavoriteIds(new Set())
      } finally {
        if (mounted) setLoadingRecommended(false)
      }
    }

    if (isAuthenticated) loadRecommended()
    return () => { mounted = false }
  }, [isAuthenticated, user?.authId, user?.role])

  const toggleFavorite = async (talentId, event) => {
    event?.stopPropagation()
    if (user?.role !== "client" || !user.authId || favoritePending.has(talentId)) return

    const wasFavorite = favoriteIds.has(talentId)
    setFavoritePending((current) => new Set(current).add(talentId))
    try {
      const result = wasFavorite
        ? await supabase.from("favorites").delete().eq("client_id", user.authId).eq("talent_id", talentId)
        : await supabase.from("favorites").insert({ client_id: user.authId, talent_id: talentId })

      if (result.error) throw result.error
      setFavoriteIds((current) => {
        const next = new Set(current)
        if (wasFavorite) next.delete(talentId)
        else next.add(talentId)
        return next
      })
      toast.success(
        wasFavorite
          ? (language === "en" ? "Removed from favorites." : "Retiré des favoris.")
          : (language === "en" ? "Added to favorites." : "Ajouté aux favoris.")
      )
    } catch (error) {
      toast.error(error?.message || (language === "en" ? "Unable to update favorites." : "Impossible de mettre à jour les favoris."))
    } finally {
      setFavoritePending((current) => {
        const next = new Set(current)
        next.delete(talentId)
        return next
      })
    }
  }


  const { stats: globalStats } = useKoraStats({ enabled: isAuthenticated, emptyOnError: true })
  const statLabelKeys = ["landing.statsTalents", "landing.statsProjects", "landing.statsCountries", "landing.statsSatisfaction"]
  const translatedGlobalStats = globalStats.map((stat, index) => ({
    ...stat,
    label: t(statLabelKeys[index] || "landing.statsTalents"),
  }))

  const [activity, setActivity] = useState([])

  useEffect(() => {
    let mounted = true

    async function loadActivity() {
      if (!user?.authId) {
        setActivity([])
        return
      }

      try {
        const { data, error } = await supabase
          .from("activity_logs")
          .select("id, action, entity_type, metadata, created_at")
          .eq("user_id", user.authId)
          .order("created_at", { ascending: false })
          .limit(5)
        if (error) throw error
        if (mounted) setActivity(data || [])
      } catch (error) {
        if (!mounted) return
        console.error("Erreur chargement activité :", error)
        setActivity([])
      }
    }

    if (isAuthenticated) loadActivity()
    else setActivity([])
    return () => { mounted = false }
  }, [isAuthenticated, user?.authId])

  const [categories, setCategories] = useState([])
  const [myRequests, setMyRequests] = useState([])

  useEffect(() => {
    if (!isAuthenticated) return undefined
    let mounted = true
    supabase
      .from("categories")
      .select("id, slug, name")
      .order("name")
      .then(({ data }) => { if (mounted) setCategories(data || []) })
    return () => { mounted = false }
  }, [isAuthenticated])

  useEffect(() => {
    if (!isAuthenticated || user?.role !== "client" || !user?.authId) {
      setMyRequests([])
      return undefined
    }
    let mounted = true
    supabase
      .from("requests")
      .select("id, title, status, created_at, talent_profiles ( first_name, last_name )")
      .eq("client_id", user.authId)
      .order("created_at", { ascending: false })
      .limit(3)
      .then(({ data, error }) => {
        if (!mounted) return
        if (error) console.warn("Demandes récentes indisponibles :", error.message)
        setMyRequests(data || [])
      })
    return () => { mounted = false }
  }, [isAuthenticated, user?.authId, user?.role])

  if (isLoading || !user) return null


  const firstName = user.name?.split(" ")[0] || user.name
  const en = language === "en"
  const isClient = user.role === "client"
  const browseHref = isClient ? "/client/browse" : "/categories"
  const requestStatusLabel = (status) => ({
    pending: en ? "Pending" : "En attente",
    accepted: en ? "Accepted" : "Acceptée",
    rejected: en ? "Declined" : "Refusée",
    cancelled: en ? "Cancelled" : "Annulée",
    completed: en ? "Completed" : "Terminée",
  }[status] || status)

  return (
    <div className="mx-auto w-full max-w-5xl space-y-7 pb-4">
      <motion.section initial="hidden" animate="visible" variants={stagger} className="space-y-3">
        <motion.div variants={fadeInUp} custom={0} className="kx-hero">
          <p className="kx-hero-kicker flex items-center gap-1.5">
            <HandWaving className="h-3.5 w-3.5" aria-hidden="true" />
            {en ? "Welcome back" : "Bon retour"}
          </p>
          <h1 className="kx-hero-title">{en ? `Hello, ${firstName}` : `Bonjour, ${firstName}`}</h1>
          <p className="kx-hero-text">
            {isClient ? t("home.clientIntro") : user.role === "manager" ? t("home.managerIntro") : t("home.adminIntro")}
          </p>
          <button type="button" className="kx-searchbtn" onClick={() => navigate(browseHref)}>
            <Search className="h-5 w-5" aria-hidden="true" />
            {en ? "Search a talent, a skill…" : "Rechercher un talent, un métier…"}
          </button>
        </motion.div>

        {categories.length > 0 ? (
          <ChipRow label={en ? "Categories" : "Catégories"}>
            {categories.map((category) => (
              <Chip
                key={category.id}
                onClick={() => navigate(isClient ? `/client/browse?categorie=${category.id}` : `/categories`)}
              >
                {category.name}
              </Chip>
            ))}
          </ChipRow>
        ) : null}
      </motion.section>

      <section>
        <StatStrip
          items={[
            { label: t("landing.statsTalents"), value: translatedGlobalStats[0]?.value ?? "—", icon: Users },
            { label: t("landing.statsProjects"), value: translatedGlobalStats[1]?.value ?? "—", icon: Briefcase },
            { label: t("landing.statsCountries"), value: translatedGlobalStats[2]?.value ?? "—", icon: Globe2 },
          ]}
        />
      </section>

      <section>
        <SectionHead
          title={t("home.recommendedTalents")}
          hint={en ? "Hand-picked on KORA" : "La sélection KORA du moment"}
          actionLabel={en ? "See all" : "Tout voir"}
          onAction={() => navigate(browseHref)}
        />
        {loadingRecommended ? (
          <div className="kx-tilerail" aria-busy="true">
            {[0, 1, 2].map((i) => <div key={i} className="kx-tile aspect-[4/6] animate-pulse" />)}
          </div>
        ) : recommended.length === 0 ? (
          <EmptyBlock icon={Users} title={t("home.noPublishedTalents")} />
        ) : (
          <div className="kx-tilerail">
            {recommended.map((talent) => (
              <TalentTile
                key={talent.id}
                talent={{
                  ...talent,
                  priceText: talent.price !== null ? formatCurrency(talent.price) : null,
                }}
                onOpen={() => navigate(`/talent/${talent.id}`)}
                favorite={favoriteIds.has(talent.id)}
                onToggleFavorite={isClient ? () => toggleFavorite(talent.id) : undefined}
                favoriteLabel={favoriteIds.has(talent.id) ? t("browse.favoriteRemove") : t("browse.favoriteAdd")}
                priceLabel={rateOnRequestLabel(language)}
                perDayLabel={en ? "/day" : "/jour"}
              />
            ))}
          </div>
        )}
      </section>

      {isClient ? (
        <section>
          <SectionHead
            title={en ? "Your requests" : "Vos demandes"}
            actionLabel={myRequests.length ? (en ? "All" : "Toutes") : undefined}
            onAction={() => navigate("/client/requests")}
          />
          {myRequests.length === 0 ? (
            <EmptyBlock
              icon={FileText}
              title={en ? "No request yet" : "Aucune demande pour l'instant"}
              text={en ? "Find a talent and send a booking request in a few taps." : "Trouvez un talent et envoyez une demande de réservation en quelques gestes."}
              action={<Button onClick={() => navigate("/client/browse")} className="rounded-full">{en ? "Find a talent" : "Trouver un talent"}</Button>}
            />
          ) : (
            <ListGroup>
              {myRequests.map((request) => {
                const talentName = [request.talent_profiles?.first_name, request.talent_profiles?.last_name].filter(Boolean).join(" ")
                return (
                  <ListRow
                    key={request.id}
                    leading={<span className="kx-row-icon"><FileText className="h-5 w-5" /></span>}
                    title={request.title || (en ? "Request" : "Demande")}
                    subtitle={talentName || undefined}
                    meta={timeAgo(request.created_at, language)}
                    trailing={<StatusPill status={request.status}>{requestStatusLabel(request.status)}</StatusPill>}
                    onClick={() => navigate("/client/requests")}
                  />
                )
              })}
            </ListGroup>
          )}
        </section>
      ) : null}

      <section>
        <SectionHead title={t("dashboard.recentActivity")} hint={t("home.latestActions")} />
        {activity.length === 0 ? (
          <EmptyBlock icon={TrendingUp} title={t("dashboard.noActivity")} />
        ) : (
          <ListGroup>
            {activity.map((a) => {
              const { Icon, bg, color } = activityIcon(a.action)
              return (
                <ListRow
                  key={a.id}
                  leading={<span className={cn("kx-row-icon", bg)}><Icon className={cn("h-5 w-5", color)} /></span>}
                  title={`${a.action}${a.entity_type ? ` · ${a.entity_type}` : ""}`}
                  subtitle={timeAgo(a.created_at, language)}
                />
              )
            })}
          </ListGroup>
        )}
      </section>
    </div>
  )
}

function CheckCircle2Icon(props) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><path d="m9 11 3 3L22 4"/></svg>
  )
}