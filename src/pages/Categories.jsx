import { useEffect, useMemo, useState } from "react"
import { getVisibleDailyRate, rateOnRequestLabel } from "@/lib/talentRate.js"
import { useNavigate, useSearchParams } from "react-router-dom"
import { motion } from "framer-motion"
import {
  Grid3X3,
  Search,
  ChevronRight,
  Users,
  ArrowRight,
  X,
  Star,
  MapPin,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import LandingHeader from "@/components/landing/LandingHeader.jsx"
import LandingFooter from "@/components/landing/LandingFooter.jsx"
import { supabase } from "@/lib/supabase"
import { resolveTalentProfileMediaBatch } from "@/lib/talentMedia"
import { getCategoryIcon } from "@/lib/categoryIcons"
import { cn, formatCurrency } from "@/lib/utils"
import { useKoraStats } from "@/lib/useKoraStats"

const fadeInUp = {
  hidden: { opacity: 0, y: 20 },
  visible: (i = 0) => ({ opacity: 1, y: 0, transition: { delay: i * 0.05, duration: 0.5 } }),
}
const stagger = { hidden: {}, visible: { transition: { staggerChildren: 0.06 } } }

function normalize(value) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/&/g, "et")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
}

const CATEGORY_ALIASES = {
  music: ["music", "musique", "musicien", "chanteur", "chanteuse", "danseur", "danseuse", "spectacle", "artiste-musicien"],
  fashion: ["fashion", "mode", "mannequin", "mannequinat", "styliste", "modele"],
  influence: ["influence", "influenceur", "influenceuse", "createur-de-contenu", "createur", "content-creator", "streamer"],
  sport: ["sport", "sportif", "sportive", "athlete", "coach-sportif"],
  events: ["evenementiel", "evenement", "hote", "hotesse", "dj", "organisateur", "decorateur"],
  culture: ["culture", "traditions", "griot", "conteur", "conteuse", "folklore", "percussion"],
  cinema: ["cinema", "audiovisuel", "acteur", "actrice", "realisateur", "realisatrice", "cadreur", "technicien", "plateau"],
  voice: ["voix", "doublage", "voix-off", "speaker", "speakerine"],
  comedy: ["humour", "humoriste", "animation", "animateur", "animatrice", "mc", "maitre-de-ceremonie"],
  beauty: ["beaute", "image", "maquilleur", "maquilleuse", "coiffeur", "coiffeuse", "styliste-plateau"],
  gastronomy: ["gastronomie", "traiteur", "chef", "cuisine", "chef-prive"],
}

function categoryMatches(talent, category) {
  if (!category || category === "all") return true
  const values = [
    talent?.category_id,
    talent?.categories?.id,
    talent?.categories?.slug,
    talent?.categories?.name,
  ].map(normalize).filter(Boolean)
  const wanted = new Set([
    category.id,
    category.slug,
    category.name,
    ...(CATEGORY_ALIASES[category.slug] || []),
  ].map(normalize))
  return values.some((value) => wanted.has(value))
}

function getInitials(name = "Talent") {
  return name.trim().split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join("").toUpperCase() || "T"
}

export default function Categories() {
  const navigate = useNavigate()

  const [searchParams, setSearchParams] = useSearchParams()
  const [active, setActive] = useState(() => searchParams.get("category") || "all")
  const [categories, setCategories] = useState([])
  const [categoriesLoading, setCategoriesLoading] = useState(true)
  const [categoriesError, setCategoriesError] = useState("")
  const [search, setSearch] = useState("")
  const { categoryCounts } = useKoraStats()

  const [talents, setTalents] = useState([])
  const [talentsLoading, setTalentsLoading] = useState(true)
  const [talentsError, setTalentsError] = useState("")

  useEffect(() => {
    let mounted = true

    const loadCategories = async () => {
      setCategoriesLoading(true)
      setCategoriesError("")
      try {
        const { data, error } = await supabase
          .from("categories")
          .select("id, slug, name, icon")
          .eq("is_active", true)
          .order("name", { ascending: true })

        if (error) throw error
        if (mounted) setCategories(data || [])
      } catch (error) {
        if (mounted) {
          setCategories([])
          setCategoriesError(error?.message || "Impossible de charger les catégories.")
        }
      } finally {
        if (mounted) setCategoriesLoading(false)
      }
    }

    loadCategories()
    return () => { mounted = false }
  }, [])

  useEffect(() => {
    setActive(searchParams.get("category") || "all")
  }, [searchParams])

  useEffect(() => {
    if (active !== "all" && categories.length && !categories.some((category) => category.slug === active)) {
      setActive("all")
      const next = new URLSearchParams(searchParams)
      next.delete("category")
      setSearchParams(next, { replace: true })
    }
  }, [active, categories, searchParams, setSearchParams])

  const selectCategory = (slug) => {
    setActive(slug)
    const next = new URLSearchParams(searchParams)
    if (slug === "all") next.delete("category")
    else next.set("category", slug)
    setSearchParams(next, { replace: true })
  }

  useEffect(() => {
    let mounted = true
    let channel

    const loadTalents = async () => {
      setTalentsLoading(true)
      setTalentsError("")

      const { data, error } = await supabase
        .from("talent_profiles")
        .select(`
          id,
          first_name,
          last_name,
          title,
          city,
          daily_rate,
          show_daily_rate,
          currency,
          rating,
          reviews_count,
          verified,
          available,
          avatar_url,
          category_id,
          categories ( id, slug, name ),
          countries ( name ),
          talent_profile_skills ( skills ( name ) )
        `)
        .eq("status", "published")
        .eq("is_visible", true)
        .order("rating", { ascending: false })
        .limit(100)

      if (!mounted) return

      if (error) {
        console.error("Erreur talents catégories :", error)
        setTalents([])
        setTalentsError(error.message || "Impossible de charger les talents.")
      } else {
        const resolvedTalents = await resolveTalentProfileMediaBatch(data || [])
        if (!mounted) return
        setTalents(resolvedTalents)
      }

      setTalentsLoading(false)
    }

    loadTalents()

    channel = supabase
      .channel("kora-categories-talents")
      .on("postgres_changes", { event: "*", schema: "public", table: "talent_profiles" }, loadTalents)
      .subscribe()

    return () => {
      mounted = false
      if (channel) supabase.removeChannel(channel)
    }
  }, [])

  const filtered = categories.filter((category) =>
    category.name.toLowerCase().includes(search.toLowerCase()) ||
    category.slug.toLowerCase().includes(search.toLowerCase())
  )

  const activeCategory = categories.find((category) => category.slug === active)
  const selectedTalents = useMemo(() => {
    return talents
      .filter((talent) => categoryMatches(talent, activeCategory))
      .slice(0, 8)
  }, [talents, activeCategory])

  const allTalentCount = categories.reduce(
    (sum, category) => sum + Number(categoryCounts[category.slug] || 0),
    0,
  )
  const activeTalentCount = active === "all" ? allTalentCount : (categoryCounts[active] ?? 0)

  return (
    <div className="min-h-screen bg-gradient-to-b from-background via-accent/10 to-background kora-public-shell kora-categories-page">
      <LandingHeader />

      <div className="relative overflow-hidden">
        <div className="absolute inset-0 pointer-events-none">
          <div className="absolute -top-40 left-1/4 w-[500px] h-[500px] rounded-full bg-gold/10 blur-3xl" />
        </div>
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 text-center">
          <Badge variant="gold" className="mb-4 px-4 py-1.5 text-xs font-bold">
            {categories.length} domaines • {allTalentCount.toLocaleString("fr-FR")} {allTalentCount > 1 ? "talents" : "talent"}
          </Badge>
          <h1 className="text-4xl sm:text-5xl font-black tracking-tight mb-4">
            Explorez toutes les <span className="gold-text-gradient">catégories</span>
          </h1>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto mb-8">
            Des développeurs nigérians aux designers ivoiriens, trouvez l'expert qu'il vous faut
          </p>
          <div className="max-w-xl mx-auto relative">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
            <Input
              placeholder="Rechercher une catégorie, un talent..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-12 h-14 text-base rounded-2xl shadow-lg shadow-gold/5 border-gold/20"
            />
            {search && (
              <button type="button" aria-label="Effacer la recherche" onClick={() => setSearch("")} className="absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </div>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-24 space-y-14">
        <motion.section initial="hidden" animate="visible" variants={stagger}>
          <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-6 gap-4">
            <div>
              <h2 className="text-2xl font-black tracking-tight">Toutes les catégories</h2>
              <p className="text-muted-foreground font-medium">Sélectionnez une catégorie pour affiner</p>
            </div>
            {active !== "all" && (
              <Button variant="ghost" size="sm" onClick={() => selectCategory("all")} className="gap-1.5">
                <X className="h-4 w-4" /> Effacer le filtre
              </Button>
            )}
          </div>
          {categoriesLoading ? (
            <Card><CardContent className="p-8 text-center text-sm text-muted-foreground">Chargement des catégories…</CardContent></Card>
          ) : categoriesError ? (
            <Card><CardContent role="alert" className="p-8 text-center text-sm text-destructive">{categoriesError}</CardContent></Card>
          ) : categories.length === 0 ? (
            <Card><CardContent className="p-8 text-center text-sm text-muted-foreground">Aucune catégorie active.</CardContent></Card>
          ) : (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <motion.button
              onClick={() => selectCategory("all")}
              variants={fadeInUp}
              custom={0}
              whileHover={{ y: -4 }}
              className={cn(
                "relative rounded-2xl border-2 p-5 text-left transition-all duration-200 overflow-hidden",
                active === "all"
                  ? "border-gold bg-gradient-to-br from-gold/15 to-amber-50 shadow-lg shadow-gold/10 ring-2 ring-gold/20"
                  : "border-border/60 hover:border-gold/30 hover:bg-gold/5"
              )}
            >
              <div className="flex items-center justify-between mb-3">
                <div className="w-12 h-12 rounded-xl gold-gradient flex items-center justify-center shadow-md shadow-gold/20">
                  <Grid3X3 className="h-6 w-6 text-primary-foreground" />
                </div>
                {active === "all" && <Badge variant="gold" className="text-[10px] font-bold">Sélectionné</Badge>}
              </div>
              <h3 className="font-black text-lg mb-1">Voir tout</h3>
              <p className="text-sm font-semibold text-muted-foreground">
                {allTalentCount.toLocaleString("fr-FR")} {allTalentCount > 1 ? "talents" : "talent"}
              </p>
            </motion.button>
            {filtered.map((cat, i) => {
              const Icon = getCategoryIcon(cat.icon || cat.slug)
              const isActive = active === cat.slug
              const categoryTalent = talents.find((talent) => Boolean(talent.avatar_url) && categoryMatches(talent, cat))
              return (
                <motion.button
                  key={cat.id}
                  onClick={() => selectCategory(cat.slug)}
                  variants={fadeInUp}
                  custom={i + 1}
                  whileHover={{ y: -4 }}
                  className={cn(
                    "relative rounded-2xl border-2 p-5 text-left transition-all duration-200 overflow-hidden",
                    isActive
                      ? "border-gold bg-gradient-to-br from-gold/15 to-amber-50 shadow-lg shadow-gold/10 ring-2 ring-gold/20"
                      : "border-border/60 hover:border-gold/30 hover:bg-gold/5"
                  )}
                >
                  <div className="kora-category-card-media">
                    {categoryTalent?.avatar_url ? (
                      <img src={categoryTalent.avatar_url} alt="" loading="lazy" decoding="async" />
                    ) : (
                      <div className="kora-category-card-fallback"><Icon className="h-7 w-7" strokeWidth={1.7} /></div>
                    )}
                    {isActive && <Badge variant="gold" className="kora-category-selected">Sélectionné</Badge>}
                  </div>
                  <h3 className="font-black text-base mb-1 line-clamp-2 min-h-[2.5rem]">{cat.name}</h3>
                  <p className="text-sm font-bold gold-text-gradient">{(categoryCounts[cat.slug] ?? 0).toLocaleString("fr-FR")} {(categoryCounts[cat.slug] ?? 0) > 1 ? "talents" : "talent"}</p>
                </motion.button>
              )
            })}
          </div>
          )}
        </motion.section>

        <motion.section initial="hidden" animate="visible" variants={stagger} className="space-y-6">
          <div className="flex items-end justify-between flex-wrap gap-4">
            <div>
              {activeCategory ? (
                <>
                  <Badge variant="default" className="mb-2 px-3 py-1 text-xs font-bold">{activeCategory.name}</Badge>
                  <h2 className="text-2xl font-black tracking-tight">Talents en {activeCategory.name.toLowerCase()}</h2>
                  <p className="text-muted-foreground font-medium">{activeTalentCount.toLocaleString("fr-FR")} profil{activeTalentCount > 1 ? "s" : ""} trouvé{activeTalentCount > 1 ? "s" : ""} dans cette catégorie</p>
                </>
              ) : (
                <>
                  <Badge variant="gold" className="mb-2 px-3 py-1 text-xs font-bold">Toutes catégories</Badge>
                  <h2 className="text-2xl font-black tracking-tight">Talents en vedette</h2>
                  <p className="text-muted-foreground font-medium">Une sélection des meilleurs profils du moment</p>
                </>
              )}
            </div>
          </div>

          {talentsLoading ? (
            <Card>
              <CardContent className="p-16 text-center text-sm text-muted-foreground">
                Chargement des talents…
              </CardContent>
            </Card>
          ) : talentsError ? (
            <Card>
              <CardContent className="p-16 text-center">
                <div className="w-16 h-16 mx-auto rounded-2xl bg-red-500/10 flex items-center justify-center mb-4">
                  <Users className="h-8 w-8 text-red-600" />
                </div>
                <h3 className="text-xl font-bold mb-2">Impossible de charger les talents</h3>
                <p className="text-muted-foreground mb-6">{talentsError}</p>
              </CardContent>
            </Card>
          ) : selectedTalents.length === 0 ? (
            <Card>
              <CardContent className="p-16 text-center">
                <div className="w-16 h-16 mx-auto rounded-2xl bg-gold/10 flex items-center justify-center mb-4">
                  <Users className="h-8 w-8 text-gold-dark" />
                </div>
                <h3 className="text-xl font-bold mb-2">Aucun talent dans cette catégorie pour le moment</h3>
                <p className="text-muted-foreground mb-6">Revenez plus tard ou explorez d'autres catégories</p>
                <Button onClick={() => selectCategory("all")} className="gap-2">
                  Voir tous les talents <ChevronRight className="h-4 w-4" />
                </Button>
              </CardContent>
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5">
              {selectedTalents.map((t, i) => (
                <motion.div
                  key={t.id}
                  variants={fadeInUp}
                  custom={i}
                  whileHover={{ y: -5 }}
                  transition={{ type: "spring", stiffness: 300 }}
                  onClick={() => navigate(`/talent/${t.id}`)}
                  className="cursor-pointer"
                >
                  <Card className="h-full">
                    <CardContent className="p-5 space-y-4">
                      <div className="flex items-start gap-3">
                        <Avatar className="h-14 w-14 ring-2 ring-gold/30">
                          <AvatarImage src={t.avatar_url || undefined} alt="" />
                          <AvatarFallback className="text-base">{getInitials(`${t.first_name || ""} ${t.last_name || ""}`.trim() || t.title)}</AvatarFallback>
                        </Avatar>
                        <div className="flex-1 min-w-0">
                          <p className="font-bold truncate">{`${t.first_name || ""} ${t.last_name || ""}`.trim() || t.title || "Talent"}</p>
                          <p className="text-xs text-muted-foreground flex items-center gap-1">
                            <MapPin className="h-3 w-3" />{t.countries?.name || t.city || "Localisation non renseignée"}
                          </p>
                          <div className="flex items-center gap-1 mt-1">
                            <Star className="h-3 w-3 text-amber-500 fill-amber-500" />
                            <span className="text-xs font-bold">{Number(t.rating || 0) > 0 ? Number(t.rating).toFixed(1) : "—"}</span>
                            <span className="text-[10px] text-muted-foreground">({Number(t.reviews_count || 0)})</span>
                          </div>
                        </div>
                      </div>
                      <p className="font-bold text-sm mb-1 line-clamp-1">{t.title || "Talent"}</p>
                      <div className="flex flex-wrap gap-1.5">
                        {(t.talent_profile_skills || []).map((row) => row.skills?.name).filter(Boolean).slice(0, 4).map((skill) => <Badge key={skill} variant="secondary" className="text-[10px]">{skill}</Badge>)}
                      </div>
                      <div className="pt-3 border-t border-border/50 flex items-center justify-between">
                        <div>
                          {getVisibleDailyRate(t) !== null ? (
                            <>
                              <p className="text-[10px] text-muted-foreground">À partir de</p>
                              <p className="text-lg font-black gold-text-gradient">{formatCurrency(getVisibleDailyRate(t), t.currency || "XOF")}<span className="text-[10px] text-muted-foreground ml-1 font-medium">/jour</span></p>
                            </>
                          ) : (
                            <p className="text-sm font-bold text-muted-foreground">{rateOnRequestLabel("fr")}</p>
                          )}
                        </div>
                        <Button size="sm" variant="outline" className="text-xs gap-1">
                          Voir <ArrowRight className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>
              ))}
            </div>
          )}
        </motion.section>
      </main>
      <LandingFooter />
    </div>
  )
}