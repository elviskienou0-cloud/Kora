import { getVisibleDailyRate, rateOnRequestLabel } from "@/lib/talentRate.js";
import { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";


import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/lib/AuthContext";
import { supabase } from "@/lib/supabase";
import { useI18n } from "@/i18n/kora-i18n.jsx";
import { resolveTalentProfileMediaBatch } from "@/lib/talentMedia";
import { Chip, ChipRow, EmptyBlock, PageHead, TalentTile } from "@/components/kora/mobile.jsx";
import { buildMessagesUrl, createDirectConversation } from "@/lib/messaging";
import {
  Heart,
  Search,
  ArrowRight,
  X,
  Loader2,
  AlertCircle,
  MessageCircle,
} from "lucide-react";



export default function ClientFavorites() {
  const { user } = useAuth();
  const { t, language } = useI18n();
  const navigate = useNavigate();

  const [contactingTalentId, setContactingTalentId] = useState(null);

  const [search, setSearch] = useState("");
  const [activeCategory, setActiveCategory] = useState("all");
  const [favorites, setFavorites] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  useEffect(() => {
    if (!user?.authId) return;

    let mounted = true;

    async function loadFavorites() {
      setLoading(true);
      setLoadError("");

      try {
        const { data: favRows, error: favError } = await supabase
          .from("favorites")
          .select("id, talent_id, created_at")
          .eq("client_id", user.authId)
          .order("created_at", { ascending: false });

        if (favError) throw favError;

        const talentIds = (favRows || []).map((f) => f.talent_id).filter(Boolean);

        if (!mounted) return;

        if (talentIds.length === 0) {
          setFavorites([]);
          return;
        }

        const { data: talentRows, error: talentError } = await supabase
          .from("talent_profiles")
          .select(`
            id,
            first_name,
            last_name,
            title,
            city,
            daily_rate,
            show_daily_rate,
            rating,
            reviews_count,
            completed_projects,
            verified,
            available,
            managed_by,
            avatar_url,
            categories ( id, slug, name ),
            countries ( name ),
            talent_profile_skills ( skills ( name ) )
          `)
          .in("id", talentIds);

        if (talentError) throw talentError;

        if (!mounted) return;

        const talentById = new Map((talentRows || []).map((t) => [t.id, t]));

        const merged = (favRows || [])
          .map((f) => {
            const t = talentById.get(f.talent_id);
            if (!t) return null;
            return {
              id: t.id,
              firstName: t.first_name || "",
              lastName: t.last_name || "",
              title: t.title || "",
              city: t.city || "",
              country: t.countries?.name || "",
              rate: getVisibleDailyRate(t),
              rating: Number(t.rating) || 0,
              reviews: Number(t.reviews_count) || 0,
              completedProjects: Number(t.completed_projects) || 0,
              verified: !!t.verified,
              available: !!t.available,
              managedBy: t.managed_by || null,
              categoryId: t.categories?.id || null,
              categoryLabel: t.categories?.name || null,
              skills: (t.talent_profile_skills || []).map((s) => s.skills?.name).filter(Boolean),
              savedAt: f.created_at,
              avatarPath: t.avatar_url || null,
            };
          })
          .filter(Boolean);

        setFavorites(merged);
      } catch (err) {
        console.error("Erreur chargement des favoris :", err);
        if (mounted) setLoadError(t("favorites.loadError"));
      } finally {
        if (mounted) setLoading(false);
      }
    }

    loadFavorites();

    return () => {
      mounted = false;
    };
  }, [user?.authId, t]);

  const categories = useMemo(() => {
    const seen = new Map();
    favorites.forEach((t) => {
      if (t.categoryId && !seen.has(t.categoryId)) {
        seen.set(t.categoryId, t.categoryLabel || t("favorites.categoryOther"));
      }
    });
    return [
      { id: "all", label: t("favorites.all") },
      ...Array.from(seen.entries()).map(([id, label]) => ({ id, label })),
    ];
  }, [favorites, t]);

  const filtered = favorites.filter((t) => {
    const matchSearch =
      !search ||
      `${t.firstName} ${t.lastName}`.toLowerCase().includes(search.toLowerCase()) ||
      t.title.toLowerCase().includes(search.toLowerCase());

    const matchCategory = activeCategory === "all" || t.categoryId === activeCategory;

    return matchSearch && matchCategory;
  });

  const handleContact = async (talent) => {
    if (!user?.authId) {
      navigate("/login")
      return
    }

    if (!talent?.managedBy) {
      toast.error(t("favorites.managerUnavailable"))
      return
    }

    if (talent.managedBy === user.authId) {
      toast.info(t("favorites.ownTalent"))
      return
    }

    setContactingTalentId(talent.id)

    try {
      const conversationId = await createDirectConversation(talent.managedBy, talent.id)
      navigate(buildMessagesUrl(conversationId))
    } catch (error) {
      console.error("Erreur ouverture conversation favori :", error)
      toast.error(t("favorites.contactError"))
    } finally {
      setContactingTalentId(null)
    }
  }

  const [avatarUrls, setAvatarUrls] = useState({});

  useEffect(() => {
    const withAvatar = favorites.filter((item) => item.avatarPath);
    if (!withAvatar.length) return undefined;
    let mounted = true;
    resolveTalentProfileMediaBatch(withAvatar.map((item) => ({ id: item.id, avatar_url: item.avatarPath })))
      .then((rows) => {
        if (!mounted) return;
        setAvatarUrls(Object.fromEntries(rows.map((row) => [row.id, row.avatar_url])));
      })
      .catch(() => {});
    return () => { mounted = false; };
  }, [favorites]);

  const removeFavorite = async (id) => {
    if (!user?.authId) return;

    const previous = favorites;
    setFavorites((prev) => prev.filter((f) => f.id !== id));

    try {
      const { error } = await supabase
        .from("favorites")
        .delete()
        .eq("client_id", user.authId)
        .eq("talent_id", id);
      if (error) throw error;
    } catch (err) {
      console.error("Erreur suppression favori :", err);
      toast.error(t("favorites.removeError"));
      setFavorites(previous);
    }
  };

  const isEmpty = favorites.length === 0;

  return (
    <div className="mx-auto w-full max-w-6xl space-y-4">
      <PageHead
        eyebrow={language === "en" ? "Client area" : "Espace client"}
        title={t("favorites.title")}
        subtitle={favorites.length === 1 ? t("favorites.savedOne", undefined, { count: favorites.length }) : t("favorites.savedMany", undefined, { count: favorites.length })}
      />

      {!isEmpty && !loading ? (
        <>
          <div className="relative">
            <Search className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder={t("favorites.searchPlaceholder")}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-12 rounded-2xl pl-11 pr-10"
            />
            {search ? (
              <button type="button" onClick={() => setSearch("")} aria-label={t("common.close")} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground">
                <X className="h-4 w-4" />
              </button>
            ) : null}
          </div>
          {categories.length > 2 ? (
            <ChipRow label={t("favorites.title")}>
              {categories.map((cat) => (
                <Chip key={cat.id} active={activeCategory === cat.id} onClick={() => setActiveCategory(cat.id)}>{cat.label}</Chip>
              ))}
            </ChipRow>
          ) : null}
        </>
      ) : null}

      {loadError ? (
        <div className="flex items-center gap-3 rounded-2xl border border-red-500/30 bg-red-500/5 p-4 text-sm text-red-600 dark:text-red-300">
          <AlertCircle className="h-5 w-5 shrink-0" /> {loadError}
        </div>
      ) : null}

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="h-8 w-8 animate-spin text-gold" aria-label={t("common.loading")} />
        </div>
      ) : isEmpty ? (
        <EmptyBlock
          icon={Heart}
          title={t("favorites.noFavoritesTitle")}
          text={t("favorites.emptyDescription")}
          action={
            <Button className="rounded-full gold-gradient text-[#17140f]" onClick={() => navigate("/client/browse")}>
              {t("favorites.discoverAction")} <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          }
        />
      ) : filtered.length === 0 ? (
        <EmptyBlock
          icon={Search}
          title={t("browse.noResultsTitle")}
          action={<Button variant="outline" className="rounded-full" onClick={() => { setSearch(""); setActiveCategory("all") }}>{t("browse.resetFiltersAction")}</Button>}
        />
      ) : (
        <div className="kx-tilegrid">
          {filtered.map((talent) => (
            <TalentTile
              key={talent.id}
              talent={{
                id: talent.id,
                name: `${talent.firstName} ${talent.lastName}`.trim(),
                role: talent.title || talent.categoryLabel,
                city: talent.city,
                country: talent.country,
                rating: talent.rating,
                verified: talent.verified,
                avatarUrl: avatarUrls[talent.id] || null,
                priceText: talent.rate !== null
                  ? new Intl.NumberFormat(language === "en" ? "en-GB" : "fr-FR", { style: "currency", currency: "XOF", maximumFractionDigits: 0 }).format(talent.rate)
                  : null,
              }}
              onOpen={() => navigate(`/talent/${talent.id}`)}
              favorite
              onToggleFavorite={() => removeFavorite(talent.id)}
              favoriteLabel={t("browse.favoriteRemove")}
              priceLabel={rateOnRequestLabel(language)}
              perDayLabel={language === "en" ? "/day" : "/jour"}
              footer={
                <button type="button" className="kx-tile-cta" onClick={() => handleContact(talent)} disabled={contactingTalentId === talent.id}>
                  {contactingTalentId === talent.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <MessageCircle className="h-3.5 w-3.5" />}
                  {contactingTalentId === talent.id ? t("favorites.openingConversation") : t("favorites.contactAction")}
                </button>
              }
            />
          ))}
        </div>
      )}
    </div>
);
}