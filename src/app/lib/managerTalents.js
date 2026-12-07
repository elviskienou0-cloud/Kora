import { supabase } from "@/lib/supabase"
import { uploadTalentProfileMedia } from "@/lib/talentMedia"
import { addTalentPortfolioLinks, uploadTalentPortfolioFiles } from "@/lib/talentPortfolio"

// Même logique d'enregistrement que la page « Mes talents » du site,
// reprise ici pour l'assistant en étapes de l'app.

export const DEFAULT_SKILLS = [
  "Artiste Musicien", "Sport", "Créateur de contenu", "Humour & Divertissement",
  "Influenceur(e)s", "Design", "Développement", "Marketing",
]

function normalize(value) {
  return String(value || "").trim().toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "")
}

export function parseLocation(location) {
  const parts = String(location || "").split(",").map((p) => p.trim()).filter(Boolean)
  return { city: parts[0] || "", countryName: parts.slice(1).join(", ").trim() || "Burkina Faso" }
}

async function resolveCountry(countryName) {
  const { data, error } = await supabase.from("countries").select("id, code, name").order("name")
  if (error) throw error
  const wanted = normalize(countryName)
  const country = (data || []).find((c) => normalize(c.name) === wanted)
  if (!country) throw new Error(`Pays introuvable : ${countryName}`)
  return country
}

async function resolveSkill(skillName) {
  const clean = String(skillName || "").trim()
  if (!clean) return null
  const { data, error } = await supabase.from("skills").select("id, name").ilike("name", clean).maybeSingle()
  if (error) throw error
  if (data) return data
  const { data: created, error: createError } = await supabase.from("skills").insert({ name: clean }).select("id, name").single()
  if (!createError) return created
  const { data: retry, error: retryError } = await supabase.from("skills").select("id, name").ilike("name", clean).maybeSingle()
  if (retryError) throw createError
  return retry
}

/** Abonnement : expiré ? limite de talents atteinte ? */
export function subscriptionState(subscription, talentCount = 0) {
  const status = String(subscription?.status || "").toLowerCase()
  const expired = ["expired", "cancelled", "canceled"].includes(status) ||
    Boolean(subscription?.current_period_end && new Date(subscription.current_period_end).getTime() <= Date.now())
  const limit = !subscription ? 0 : subscription.talent_limit === null ? null
    : Number.isFinite(Number(subscription.talent_limit)) ? Number(subscription.talent_limit) : 0
  const limitReached = limit !== null && talentCount >= limit
  const end = subscription?.current_period_end || subscription?.trial_end || null
  const daysLeft = end ? Math.max(0, Math.ceil((new Date(end).getTime() - Date.now()) / 86_400_000)) : null
  const plan = String(subscription?.plan_name || subscription?.plan_id || subscription?.plan || "FREE")
  return { expired, limit, limitReached, canCreate: !expired && !limitReached, daysLeft, end, plan, status }
}

/** Charge un talent existant au format de l'assistant. */
export async function loadTalentForEdit(talentId, managerId) {
  const { data, error } = await supabase
    .from("talent_profiles")
    .select(`
      id, first_name, last_name, title, bio, category_id, city, available, daily_rate, show_daily_rate,
      avatar_url, cover_url, managed_by, countries ( id, name ),
      talent_profile_skills ( skills ( name ) )
    `)
    .eq("id", talentId)
    .eq("managed_by", managerId)
    .maybeSingle()
  if (error) throw error
  if (!data) throw new Error("Talent introuvable.")
  const { data: links } = await supabase.from("portfolio_items").select("title, url").eq("talent_id", talentId).eq("type", "link")
  const skills = (data.talent_profile_skills || []).map((s) => s.skills?.name).filter(Boolean)
  return {
    id: data.id,
    displayName: [data.first_name, data.last_name].filter(Boolean).join(" "),
    title: data.title || "",
    category: data.category_id || "",
    location: [data.city, data.countries?.name].filter(Boolean).join(", "),
    bio: data.bio || "",
    skills,
    available: data.available !== false,
    dailyRate: data.daily_rate ?? "",
    showDailyRate: data.show_daily_rate === true,
    avatarUrl: data.avatar_url || "",
    coverUrl: data.cover_url || "",
    portfolioLinks: (links || []).map((l) => ({ title: l.title || "", url: l.url || "" })),
  }
}

/**
 * Crée ou modifie un talent. form = { displayName, title, category, location, bio, skills,
 * available, dailyRate, showDailyRate, avatarFile, coverFile, portfolioFiles, portfolioLinks }.
 */
export async function saveManagerTalent({ managerId, editing = null, form }) {
  if (!managerId) throw new Error("Manager introuvable.")
  const { city, countryName } = parseLocation(form.location)
  if (!city) throw new Error("Indiquez une ville.")
  const country = await resolveCountry(countryName)
  const artistName = String(form.displayName || "").trim()
  if (!artistName) throw new Error("Indiquez le nom de l’artiste.")
  const categoryId = form.category
  if (!categoryId) throw new Error("Veuillez sélectionner une catégorie.")
  const title = String(form.title || "").trim() || null
  const rate = form.dailyRate === "" || form.dailyRate === null ? null : Number(form.dailyRate)

  let talentId = editing?.id
  if (editing) {
    const { error } = await supabase
      .from("talent_profiles")
      .update({
        first_name: artistName, last_name: null, title, bio: form.bio, category_id: categoryId,
        country_id: country.id, city, available: !!form.available, daily_rate: rate, show_daily_rate: form.showDailyRate === true,
      })
      .eq("id", editing.id)
      .eq("managed_by", managerId)
    if (error) throw error
  } else {
    const { data, error } = await supabase.rpc("create_manager_talent", {
      p_managed_by: managerId, p_first_name: artistName, p_last_name: null, p_title: title, p_bio: form.bio,
      p_category_id: categoryId, p_country_id: country.id, p_city: city, p_available: !!form.available,
    })
    if (error) throw new Error(error.message || error.details || error.hint || "Erreur lors de la création du talent.")
    if (!data) throw new Error("Le talent n'a pas été créé.")
    talentId = data
  }

  const before = editing?.skills || []
  const after = form.skills || []
  if (!editing || JSON.stringify([...before].sort()) !== JSON.stringify([...after].sort())) {
    const { error } = await supabase.from("talent_profile_skills").delete().eq("talent_id", talentId)
    if (error) throw error
    for (const name of after) {
      const skill = await resolveSkill(name)
      if (!skill?.id) continue
      const { error: relError } = await supabase.from("talent_profile_skills").insert({ talent_id: talentId, skill_id: skill.id })
      if (relError) throw relError
    }
  }

  if (editing) {
    const { error } = await supabase.from("portfolio_items").delete().eq("talent_id", talentId).eq("type", "link")
    if (error) throw error
  }

  if (form.avatarFile || form.coverFile) {
    const urls = await uploadTalentProfileMedia(managerId, talentId, { avatar: form.avatarFile, cover: form.coverFile })
    const update = {}
    if (urls.avatar_url) update.avatar_url = urls.avatar_url
    if (urls.cover_url) update.cover_url = urls.cover_url
    if (Object.keys(update).length) {
      const { error } = await supabase.from("talent_profiles").update(update).eq("id", talentId).eq("managed_by", managerId)
      if (error) throw error
    }
  }

  if (!editing) {
    const { error } = await supabase
      .from("talent_profiles")
      .update({ daily_rate: rate, show_daily_rate: form.showDailyRate === true })
      .eq("id", talentId)
      .eq("managed_by", managerId)
    if (error) throw error
  }

  if ((form.portfolioFiles || []).length) await uploadTalentPortfolioFiles(talentId, form.portfolioFiles)
  if ((form.portfolioLinks || []).length) await addTalentPortfolioLinks(talentId, form.portfolioLinks)
  return talentId
}

export async function publishTalent(talentId, managerId) {
  const { error } = await supabase
    .from("talent_profiles")
    .update({ status: "published", is_visible: true })
    .eq("id", talentId)
    .eq("managed_by", managerId)
  if (error) throw error
}
