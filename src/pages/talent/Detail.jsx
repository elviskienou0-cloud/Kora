import { publicOrigin } from "@/lib/platform"
import LandingHeader from "@/components/landing/LandingHeader.jsx"
// @ts-nocheck

import { useEffect, useMemo, useState } from "react"
import { useNavigate, useParams, useSearchParams } from "react-router-dom"
import { setReturnTo } from "@/lib/authReturnTo.js"
import { motion } from "framer-motion"
import { toast } from "sonner"
import {
  ArrowLeft,
  Star,
  MapPin,
  Briefcase,
  Heart,
  MessageCircle,
  Share2,
  CheckCircle2,
  ShieldCheck,
  Video,
  Image as ImageIcon,
  FileText,
  CalendarDays,
  Loader2,
  UserRound,
  ExternalLink,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import { cn } from "@/lib/utils"
import { supabase } from "@/lib/supabase"
import { useAuth } from "@/lib/AuthContext"
import { resolvePortfolioUrls } from "@/lib/talentPortfolio"
import { resolveTalentProfileMedia } from "@/lib/talentMedia"
import TalentRequestButton from "@/components/TalentRequestButton.jsx"
import { EmptyBlock, ListGroup, ListRow, Monogram, SectionHead, StatStrip, StatusPill } from "@/components/kora/mobile.jsx"
import ReportButton from "@/components/ReportButton.jsx"
import TalentReviews from "@/components/reviews/TalentReviews.jsx"
import { buildTalentShareUrl, copyTalentShareLink, getTalentShareTargets } from "@/lib/talentShare"

const LINK_APPS = [
  { test: /youtu\.?be/, name: "YouTube", short: "YT", color: "#ff0033" },
  { test: /instagram\./, name: "Instagram", short: "IG", color: "#d62976" },
  { test: /tiktok\./, name: "TikTok", short: "TT", color: "#111111" },
  { test: /facebook\.|fb\.watch|fb\.com/, name: "Facebook", short: "f", color: "#1877f2" },
  { test: /spotify\./, name: "Spotify", short: "SP", color: "#1db954" },
  { test: /soundcloud\./, name: "SoundCloud", short: "SC", color: "#ff5500" },
  { test: /deezer\./, name: "Deezer", short: "DZ", color: "#a238ff" },
  { test: /music\.apple|itunes\./, name: "Apple Music", short: "AM", color: "#fa243c" },
  { test: /boomplay\./, name: "Boomplay", short: "BP", color: "#0a84ff" },
  { test: /audiomack\./, name: "Audiomack", short: "AU", color: "#ffa200" },
  { test: /(^|\.)x\.com|twitter\./, name: "X", short: "X", color: "#000000" },
  { test: /linkedin\./, name: "LinkedIn", short: "in", color: "#0a66c2" },
  { test: /snapchat\./, name: "Snapchat", short: "SN", color: "#e6c800" },
  { test: /wa\.me|whatsapp\./, name: "WhatsApp", short: "WA", color: "#25d366" },
  { test: /behance\./, name: "Behance", short: "Be", color: "#1769ff" },
  { test: /vimeo\./, name: "Vimeo", short: "V", color: "#1ab7ea" },
]

function getLinkApp(url) {
  let host = ""
  try {
    host = new URL(url).hostname.replace(/^www\./, "")
  } catch {
    host = String(url || "")
  }
  const app = LINK_APPS.find((entry) => entry.test.test(host))
  if (app) return app
  const label = host.split(".")[0] || "Lien"
  return { name: label.charAt(0).toUpperCase() + label.slice(1), short: label.slice(0, 2).toUpperCase(), color: "#b8860b" }
}


function formatCurrency(value, currency = "XOF") {
  if (value === null || value === undefined) return "—"
  try {
    return new Intl.NumberFormat("fr-FR", {
      style: "currency",
      currency,
      maximumFractionDigits: 0,
    }).format(Number(value))
  } catch {
    return `${Number(value).toLocaleString("fr-FR")} ${currency}`
  }
}

function getInitials(name = "Talent") {
  return name.split(/\s+/).filter(Boolean).map((part) => part[0]).slice(0, 2).join("").toUpperCase() || "T"
}

function isVideo(item) {
  return item?.type === "video" || item?.mime_type?.startsWith("video/")
}

function isImage(item) {
  return item?.type === "image" || item?.mime_type?.startsWith("image/")
}

export default function TalentDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const { user, isAuthenticated } = useAuth()
  const authUserId = user?.authId || user?.id
  // Contacter / demander : réservé aux clients (et aux visiteurs, invités à se connecter).
  const canBook = !isAuthenticated || String(user?.role || "").toLowerCase() === "client"

  const [talent, setTalent] = useState(null)
  const [manager, setManager] = useState(null)
  const [skills, setSkills] = useState([])
  const [portfolio, setPortfolio] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState("")
  const [liked, setLiked] = useState(false)
  const [contacting, setContacting] = useState(false)
  const [showShareMenu, setShowShareMenu] = useState(false)

  useEffect(() => {
    if (!talent) return

    const fullName = `${talent.first_name || ""} ${talent.last_name || ""}`.trim() || "Talent KORA"
    const title = `${fullName} — Talent KORA`
    const description = (talent.bio || `${talent.title || "Professionnel"} disponible sur KORA.`).replace(/\s+/g, " ").trim().slice(0, 160)
    const url = `${publicOrigin()}/talent/${talent.id}`
    const image = talent.avatar_url || `${publicOrigin()}/favicon.svg`

    document.title = title

    const meta = {
      description,
      "og:title": title,
      "og:description": description,
      "og:type": "profile",
      "og:url": url,
      "og:image": image,
      "og:site_name": "KORA",
      "twitter:card": "summary_large_image",
      "twitter:title": title,
      "twitter:description": description,
      "twitter:image": image,
    }

    const nodes = []
    Object.entries(meta).forEach(([key, value]) => {
      const isOg = key.startsWith("og:") || key.startsWith("twitter:")
      const attr = isOg ? "property" : "name"
      let node = document.head.querySelector(`meta[${attr}="${key}"]`)
      if (!node) {
        node = document.createElement("meta")
        node.setAttribute(attr, key)
        document.head.appendChild(node)
        nodes.push({ node, attr, key })
      }
      node.setAttribute("content", value)
    })

    let canonical = document.head.querySelector('link[rel="canonical"]')
    const createdCanonical = !canonical
    if (!canonical) {
      canonical = document.createElement("link")
      canonical.setAttribute("rel", "canonical")
      document.head.appendChild(canonical)
    }
    canonical.setAttribute("href", url)

    return () => {
      document.title = "KORA — Plateforme des talents africains"
      nodes.forEach(({ node }) => node.remove())
      if (createdCanonical) canonical.remove()
    }
  }, [talent])

  useEffect(() => {
    let mounted = true

    async function loadTalent() {
      if (!id) return
      setLoading(true)
      setLoadError("")

      try {
        const { data, error } = await supabase
          .from("talent_profiles")
          .select(`
            id,
            first_name,
            last_name,
            title,
            bio,
            category_id,
            city,
            daily_rate,
            show_daily_rate,
            currency,
            rating,
            reviews_count,
            completed_projects,
            verified,
            available,
            avatar_url,
            cover_url,
            status,
            is_visible,
            managed_by,
            created_at,
            categories ( id, slug, name ),
            countries ( id, code, name ),
            talent_profile_skills ( skill_id, skills ( id, name ) )
          `)
          .eq("id", id)
          .maybeSingle()

        if (error) throw error
        if (!data) throw new Error("Ce talent n'est pas disponible.")
        const [talentWithSignedMedia, portfolioResult, managerResult] = await Promise.all([
          resolveTalentProfileMedia(data),
          supabase
            .from("portfolio_items")
            .select("id, talent_id, title, description, type, url, storage_path, mime_type, created_at")
            .eq("talent_id", id)
            .order("created_at", { ascending: true }),
          supabase.rpc("get_talent_manager_profile", { p_talent_id: id }),
        ])

        if (portfolioResult.error) throw portfolioResult.error

        const managerData = !managerResult.error
          ? managerResult.data?.[0] || null
          : null
        const portfolioWithUrls = await resolvePortfolioUrls(portfolioResult.data || [])

        if (!mounted) return

        setTalent(talentWithSignedMedia)
        setSkills((data.talent_profile_skills || []).map((item) => item.skills?.name).filter(Boolean))
        setPortfolio(portfolioWithUrls || [])
        setManager(managerData)
      } catch (error) {
        console.error("Erreur chargement fiche talent :", error)
        if (mounted) setLoadError(error?.message || "Impossible de charger ce talent.")
      } finally {
        if (mounted) setLoading(false)
      }
    }

    loadTalent()

    return () => {
      mounted = false
    }
  }, [id])



  useEffect(() => {
    if (!authUserId || !id) return

    supabase
      .from("favorites")
      .select("id")
      .eq("client_id", authUserId)
      .eq("talent_id", id)
      .maybeSingle()
      .then(({ data }) => setLiked(!!data))
  }, [authUserId, id])

  const talentName = useMemo(() => {
    if (!talent) return "Talent"
    return `${talent.first_name || ""} ${talent.last_name || ""}`.trim() || "Talent"
  }, [talent])

  const toggleFavorite = async () => {
    if (!authUserId) {
      toast.info("Connectez-vous pour enregistrer ce talent dans vos favoris.")
      setReturnTo(`/talent/${id}`)
      navigate("/login")
      return
    }

    const next = !liked
    setLiked(next)

    try {
      if (next) {
        const { error } = await supabase.from("favorites").insert({ client_id: authUserId, talent_id: id })
        if (error) throw error
      } else {
        const { error } = await supabase.from("favorites").delete().eq("client_id", authUserId).eq("talent_id", id)
        if (error) throw error
      }
    } catch (error) {
      setLiked(!next)
      toast.error(error?.message || "Impossible de modifier vos favoris")
    }
  }

  const shareUrl = id ? buildTalentShareUrl(id) : publicOrigin()
  const shareTitle = `${talentName} — Talent KORA`
  const shareText = `Découvrez le profil de ${talentName} sur KORA`
  const shareTargets = getTalentShareTargets({ url: shareUrl, title: shareTitle, text: shareText })

  const handleNativeShare = async () => {
    try {
      if (!navigator.share) {
        await copyTalentShareLink(shareUrl)
        toast.success("Lien du profil copié ✅")
        return
      }

      await navigator.share({ title: shareTitle, text: shareText, url: shareUrl })
    } catch (error) {
      if (error?.name !== "AbortError") toast.error("Impossible de partager ce profil")
    }
  }

  const handleCopyShare = async () => {
    try {
      await copyTalentShareLink(shareUrl)
      toast.success("Lien du profil copié ✅")
      setShowShareMenu(false)
    } catch (error) {
      toast.error(error?.message || "Impossible de copier le lien")
    }
  }

  const openShareTarget = (target) => {
    window.open(target, "_blank", "noopener,noreferrer,width=720,height=680")
    setShowShareMenu(false)
  }

  useEffect(() => {
    if (searchParams.get("contact") === "1" && talent && manager?.id) {
      setSearchParams({}, { replace: true })
      handleContact()
    }
  }, [searchParams, talent, manager])

  const handleContact = async () => {
    if (!isAuthenticated || !authUserId) {
      toast.info("Connectez-vous pour contacter ce talent.")
      setReturnTo(`/talent/${id}?contact=1`)
      navigate("/login")
      return
    }

    if (!manager?.id) {
      toast.error("Le manager de ce talent n'est pas disponible.")
      return
    }

    if (manager.id === authUserId) {
      toast.info("Ce talent est géré par votre propre compte.")
      return
    }

    setContacting(true)
    try {
      const { data, error } = await supabase.rpc("create_direct_conversation", {
        p_other_user_id: manager.id,
        p_talent_id: talent.id,
      })

      if (error) throw error

      const conversationId = typeof data === "string" ? data : data?.conversation_id || data?.[0]?.conversation_id
      if (!conversationId) throw new Error("Conversation introuvable.")

      // Le serveur rattache la conversation au talent et réutilise
      // automatiquement la conversation existante si elle existe déjà.
      navigate(`/messages?conversation=${conversationId}`)
    } catch (error) {
      console.error("Erreur contact manager :", error)
      toast.error(error?.message || "Impossible d'ouvrir la conversation")
    } finally {
      setContacting(false)
    }
  }

  if (loading) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center">
        <div className="flex items-center gap-3 text-muted-foreground"><Loader2 className="h-5 w-5 animate-spin" /> Chargement du profil…</div>
      </div>
    )
  }

  if (!talent || loadError) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center p-6">
        <Card className="max-w-lg w-full"><CardContent className="p-8 text-center">
          <h1 className="text-xl font-black">Talent indisponible</h1>
          <p className="text-sm text-muted-foreground mt-2">{loadError || "Ce profil n'existe pas ou n'est plus visible."}</p>
          <Button className="mt-5" onClick={() => navigate(-1)}><ArrowLeft className="h-4 w-4 mr-2" /> Retour</Button>
        </CardContent></Card>
      </div>
    )
  }

  const location = [talent.city, talent.countries?.name].filter(Boolean).join(", ") || "Localisation non renseignée"
  const published = talent.status === "published" && talent.is_visible
  const initials = getInitials(talentName)

  const portfolioLinks = portfolio.filter((item) => item.type === "link" && item.url)
  const portfolioMedia = portfolio.filter((item) => !(item.type === "link" && item.url))
  const hasRate = talent.show_daily_rate && talent.daily_rate !== null && talent.daily_rate !== undefined && talent.daily_rate !== ""
  const rateText = hasRate ? formatCurrency(talent.daily_rate, talent.currency || "XOF") : "Sur demande"
  const reviewsCount = Number(talent.reviews_count || 0)
  const ratingText = reviewsCount > 0 ? Number(talent.rating || 0).toFixed(1) : "—"
  const isOwnTalent = String(talent.managed_by || "") === String(authUserId || "")

  const shareMenu = showShareMenu ? (
    <div className="absolute right-0 top-12 z-30 w-64 rounded-2xl border bg-background p-3 shadow-xl space-y-1">
      <p className="px-2 pb-2 text-xs font-semibold text-muted-foreground">Partager ce profil</p>
      <button type="button" onClick={() => openShareTarget(shareTargets.whatsapp)} className="w-full rounded-xl px-3 py-2.5 text-left text-sm hover:bg-gold/10">WhatsApp</button>
      <button type="button" onClick={() => openShareTarget(shareTargets.facebook)} className="w-full rounded-xl px-3 py-2.5 text-left text-sm hover:bg-gold/10">Facebook</button>
      <button type="button" onClick={() => openShareTarget(shareTargets.x)} className="w-full rounded-xl px-3 py-2.5 text-left text-sm hover:bg-gold/10">X</button>
      <button type="button" onClick={handleCopyShare} className="w-full rounded-xl px-3 py-2.5 text-left text-sm hover:bg-gold/10">Copier le lien</button>
      <Separator className="my-1" />
      <button type="button" onClick={handleNativeShare} className="w-full rounded-xl px-3 py-2.5 text-left text-sm hover:bg-gold/10">Partager avec l'appareil</button>
    </div>
  ) : null

  const bookingActions = canBook ? (
    <>
      <Button variant="outline" className="h-12 w-12 shrink-0 gap-2 rounded-2xl border-gold/40 p-0 lg:w-auto lg:flex-1 lg:px-4" onClick={handleContact} disabled={contacting} aria-label="Contacter">
        {contacting ? <Loader2 className="h-4 w-4 animate-spin" /> : <MessageCircle className="h-5 w-5" />}
        <span className="hidden lg:inline">{contacting ? "Ouverture…" : "Contacter"}</span>
      </Button>
      <div className="min-w-0 flex-1">
        <TalentRequestButton
          talentId={talent.id}
          talentName={talentName}
          variant="default"
          label="Réserver"
          className="h-12 w-full gap-2 rounded-2xl gold-gradient font-bold text-[#17140f]"
        />
      </div>
    </>
  ) : null

  return (
    <div className={cn("min-h-screen bg-background pt-16 md:pt-24", canBook ? "pb-36 lg:pb-12" : "pb-12")}>
      <LandingHeader />

      <div className="mx-auto max-w-6xl md:px-6">
        <motion.section initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="relative">
          <div className="relative h-56 overflow-hidden sm:h-72 md:rounded-[28px] bg-[radial-gradient(70%_70%_at_20%_10%,rgb(245_197_66/.55),transparent_70%),linear-gradient(160deg,#2a2216,#0e0c08)]">
            {talent.cover_url ? (
              <img src={talent.cover_url} alt={`Couverture de ${talentName}`} className="absolute inset-0 h-full w-full object-cover" loading="eager" fetchPriority="high" decoding="async" />
            ) : null}
            <div className="absolute inset-0 bg-gradient-to-t from-background via-background/10 to-black/30" />
            <div className="absolute inset-x-3 top-3 flex items-center justify-between">
              <button type="button" onClick={() => navigate(-1)} aria-label="Retour" className="kx-floatbtn"><ArrowLeft className="h-5 w-5" /></button>
              <div className="relative flex gap-2">
                <button type="button" onClick={toggleFavorite} aria-label="Ajouter aux favoris" className={cn("kx-floatbtn", liked && "is-on")}><Heart className="h-5 w-5" /></button>
                <button type="button" onClick={() => setShowShareMenu((value) => !value)} aria-label="Partager" className="kx-floatbtn"><Share2 className="h-5 w-5" /></button>
                {shareMenu}
              </div>
            </div>
          </div>

          <div className="relative -mt-16 px-4 md:px-8">
            <div className="flex items-end gap-4">
              <div className="kx-monogram h-28 w-28 text-3xl" style={{ borderRadius: 30 }}>
                {talent.avatar_url ? <img src={talent.avatar_url} alt={talentName} loading="eager" decoding="async" /> : initials}
              </div>
              {talent.verified ? (
                <span className="mb-2 inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-1 text-[11px] font-bold text-emerald-600 dark:text-emerald-300">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Vérifié KORA
                </span>
              ) : null}
            </div>
            <h1 className="mt-3 font-heading text-[30px] font-extrabold leading-tight tracking-tight">{talentName}</h1>
            <p className="text-base font-bold text-gold-dark">{talent.title || "Professionnel"}</p>
            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-muted-foreground">
              <span className="flex items-center gap-1"><MapPin className="h-3.5 w-3.5" /> {location}</span>
              <span className="flex items-center gap-1"><Briefcase className="h-3.5 w-3.5" /> {talent.categories?.name || "Catégorie non renseignée"}</span>
            </div>
          </div>
        </motion.section>

        <div className="mt-5 grid grid-cols-1 gap-6 px-4 md:px-8 lg:grid-cols-3">
          <div className="space-y-6 lg:col-span-2">
            {!published ? (
              <div className="rounded-2xl border border-amber-500/25 bg-amber-500/5 p-4 text-sm text-amber-700 dark:text-amber-300">
                Ce profil n’est pas encore publié publiquement. Seul le manager propriétaire ou un administrateur peut actuellement le consulter.
              </div>
            ) : null}

            <StatStrip
              items={[
                { label: reviewsCount > 0 ? "Note" : "Aucun avis", value: ratingText, icon: Star },
                { label: "Avis", value: reviewsCount },
                { label: "Projets", value: Number(talent.completed_projects || 0) },
              ]}
            />

            <section>
              <SectionHead title="À propos" />
              <p data-i18n-ignore className="whitespace-pre-line text-[14.5px] leading-relaxed text-muted-foreground">{talent.bio || "Aucune présentation renseignée."}</p>
            </section>

            <section>
              <SectionHead title="Compétences" />
              {skills.length ? (
                <div className="flex flex-wrap gap-2">
                  {skills.map((skill) => <span key={skill} className="kx-chip">{skill}</span>)}
                </div>
              ) : <p className="text-sm text-muted-foreground">Aucune compétence renseignée.</p>}
            </section>

            <ListGroup>
              <ListRow
                leading={<span className="kx-row-icon"><CalendarDays className="h-5 w-5" /></span>}
                title={talent.available ? "Disponible" : "Indisponible"}
                subtitle={talent.available ? "Accepte de nouvelles missions" : "N'accepte pas de missions pour le moment"}
                trailing={<StatusPill status={talent.available ? "active" : "draft"}>{talent.available ? "Ouvert" : "Fermé"}</StatusPill>}
              />
              <ListRow
                leading={<Monogram name={manager?.name || "KORA"} size={40} />}
                title={manager?.name || "Manager KORA"}
                subtitle={manager ? "Gestionnaire de ce talent" : "Informations du manager indisponibles"}
                trailing={<UserRound className="h-4 w-4 text-muted-foreground" />}
              />
            </ListGroup>

            <section>
              <SectionHead title="Portfolio" hint="Photos, vidéos et liens ajoutés par le manager" />
              {portfolio.length === 0 ? (
                <EmptyBlock icon={ImageIcon} title="Aucun élément pour le moment" />
              ) : (
                <div className="space-y-3">
                  {portfolioLinks.length > 0 ? (
                    <div className="flex flex-wrap gap-2">
                      {portfolioLinks.map((item) => {
                        const app = getLinkApp(item.url)
                        return (
                          <a
                            key={item.id}
                            href={item.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex max-w-full items-center gap-2 rounded-full border border-border bg-card py-1.5 pl-1.5 pr-3 text-xs font-bold transition-colors hover:border-gold/50"
                          >
                            <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[10px] font-black text-white ring-1 ring-white/15" style={{ background: app.color }}>
                              {app.short}
                            </span>
                            <span className="truncate">{item.title && item.title !== "Portfolio" ? item.title : app.name}</span>
                            <ExternalLink className="h-3 w-3 shrink-0 text-muted-foreground" />
                          </a>
                        )
                      })}
                    </div>
                  ) : null}
                  {portfolioMedia.length > 0 ? (
                    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                      {portfolioMedia.map((item) => (
                        <a key={item.id} href={item.url || "#"} target="_blank" rel="noreferrer" className="group relative aspect-square overflow-hidden rounded-2xl border border-border bg-card">
                          {isImage(item) && item.url ? (
                            <img src={item.url} alt={item.title || talentName} className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" loading="lazy" decoding="async" />
                          ) : isVideo(item) && item.url ? (
                            <video src={item.url} className="h-full w-full bg-black object-cover" controls preload="metadata" />
                          ) : (
                            <div className="flex h-full items-center justify-center">
                              {item.type === "document" ? <FileText className="h-9 w-9 text-gold" /> : <Video className="h-9 w-9 text-gold" />}
                            </div>
                          )}
                          <span className="pointer-events-none absolute inset-x-0 bottom-0 truncate bg-gradient-to-t from-black/70 to-transparent px-2.5 pb-2 pt-6 text-xs font-bold text-white">{item.title || "Portfolio"}</span>
                        </a>
                      ))}
                    </div>
                  ) : null}
                </div>
              )}
            </section>

            <TalentReviews talentId={talent.id} />

            <div className="flex items-center justify-between gap-3 rounded-2xl border border-border p-4 text-xs text-muted-foreground">
              <span className="flex items-center gap-2"><ShieldCheck className="h-4 w-4 shrink-0 text-gold" /> {talent.verified ? "Profil vérifié par KORA." : "Profil publié par son manager sur KORA."}</span>
              {!isOwnTalent ? <ReportButton targetType="talent" targetId={talent.id} redirectPath={`/talent/${id}`} variant="ghost" className="h-8 rounded-full text-xs" /> : null}
            </div>
          </div>

          <aside className="hidden lg:block">
            <div className="sticky top-24 space-y-4 rounded-[24px] border border-gold/25 bg-card p-5 shadow-xl shadow-gold/5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="kx-eyebrow">Cachet</p>
                  <p className={cn("font-heading font-extrabold tracking-tight", hasRate ? "text-3xl gold-text-gradient" : "text-lg text-muted-foreground")}>{rateText}</p>
                  {hasRate ? <p className="text-xs text-muted-foreground">par jour</p> : null}
                </div>
                <StatusPill status={talent.available ? "active" : "draft"}>{talent.available ? "Disponible" : "Indisponible"}</StatusPill>
              </div>
              {canBook ? <div className="flex flex-col gap-2">{bookingActions}</div> : (
                <p className="text-xs text-muted-foreground">Le contact et les demandes de réservation sont réservés aux comptes clients.</p>
              )}
            </div>
          </aside>
        </div>
      </div>

      {canBook ? (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-gold/15 bg-background/90 px-4 pt-3 backdrop-blur-xl lg:hidden" style={{ paddingBottom: "calc(12px + env(safe-area-inset-bottom, 0px))" }}>
          <div className="mx-auto flex max-w-xl items-center gap-3">
            <div className="min-w-0 shrink-0">
              <p className="font-heading text-[16px] font-extrabold leading-tight">{rateText}</p>
              <p className="text-[11px] font-semibold text-muted-foreground">{hasRate ? "par jour" : "Cachet"}</p>
            </div>
            <div className="flex min-w-0 flex-1 gap-2">{bookingActions}</div>
          </div>
        </div>
      ) : null}
    </div>
  )
}