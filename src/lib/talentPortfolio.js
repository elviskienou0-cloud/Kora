import { supabase } from "@/lib/supabase"

export const TALENT_PORTFOLIO_BUCKET = "talent-portfolio"

export const MAX_PORTFOLIO_FILE_SIZE = 50 * 1024 * 1024
export const ALLOWED_PORTFOLIO_MIME_TYPES = new Set([
  "image/jpeg", "image/png", "image/webp", "image/gif", "image/avif",
  "video/mp4", "video/webm", "video/quicktime", "application/pdf",
])

export function validatePortfolioFile(file) {
  if (!file) return "Fichier invalide."
  if (!ALLOWED_PORTFOLIO_MIME_TYPES.has(file.type)) {
    return "Format non pris en charge. Utilisez JPG, PNG, WebP, GIF, AVIF, MP4, WebM, MOV ou PDF."
  }
  if (!Number.isFinite(file.size) || file.size <= 0 || file.size > MAX_PORTFOLIO_FILE_SIZE) {
    return "Chaque fichier doit peser au maximum 50 Mo."
  }
  return null
}

// N'autorise que les liens web (http/https). Bloque javascript:, data:, vbscript:…
// qui seraient exécutés au clic sur la fiche publique du talent (XSS stocké).
export function safeExternalUrl(value) {
  const raw = String(value ?? "").trim()
  if (!raw) return null
  try {
    const parsed = new URL(raw)
    return parsed.protocol === "https:" || parsed.protocol === "http:" ? parsed.href : null
  } catch {
    return null
  }
}

export function getPortfolioTypeFromMime(mime = "") {
  if (mime.startsWith("image/")) return "image"
  if (mime.startsWith("video/")) return "video"
  if (mime === "application/pdf") return "document"
  return "file"
}

export function getPortfolioTypeFromUrl(url = "") {
  try {
    const pathname = new URL(url).pathname.toLowerCase()

    if (/\.(png|jpe?g|webp|gif|avif)$/.test(pathname)) {
      return "image"
    }

    if (/\.(mp4|webm|mov|m4v|ogg)$/.test(pathname)) {
      return "video"
    }
  } catch {
    // Keep link as default when the URL cannot be parsed locally.
  }

  return "link"
}

export async function uploadTalentPortfolioFiles(talentId, files = []) {
  const selected = (files || []).filter(Boolean)

  if (!talentId || selected.length === 0) {
    return []
  }

  const createdRows = []

  for (const file of selected) {
    const validationError = validatePortfolioFile(file)
    if (validationError) throw new Error(validationError)
    const cleanName = String(file.name || "fichier")
      .trim()
      .replace(/[^a-zA-Z0-9._-]+/g, "-")
      .replace(/-+/g, "-")
      .slice(0, 120)

    const id = globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2, 12)}`
    const path = `${talentId}/${id}-${cleanName}`

    const { error: uploadError } = await supabase.storage
      .from(TALENT_PORTFOLIO_BUCKET)
      .upload(path, file, {
        cacheControl: "3600",
        upsert: false,
        contentType: file.type || undefined,
      })

    if (uploadError) {
      throw new Error(
        `Upload impossible pour ${file.name}: ${uploadError.message}`
      )
    }

    const payload = {
      talent_id: talentId,
      title: cleanName,
      description: "",
      type: getPortfolioTypeFromMime(file.type),
      // On stocke temporairement le chemin.
      // Detail le remplace par une URL signée.
      url: path,
      storage_path: path,
      mime_type: file.type || null,
      created_at: new Date().toISOString(),
    }

    const { data: row, error: rowError } = await supabase
      .from("portfolio_items")
      .insert(payload)
      .select(
        "id, talent_id, title, description, type, url, storage_path, mime_type, created_at"
      )
      .single()

    if (rowError) {
      await supabase.storage
        .from(TALENT_PORTFOLIO_BUCKET)
        .remove([path])

      throw rowError
    }

    createdRows.push(row)
  }

  return createdRows
}

export async function addTalentPortfolioLinks(talentId, links = []) {
  const normalized = (links || [])
    .map((item) => ({
      title:
        String(item.title || "Lien portfolio").trim() ||
        "Lien portfolio",
      url: safeExternalUrl(item.url),
    }))
    .filter((item) => item.url)

  if (!talentId || normalized.length === 0) {
    return []
  }

  const payload = normalized.map((item) => ({
    talent_id: talentId,
    title: item.title,
    description: "",
    type: "link",
    url: item.url,
    storage_path: null,
    mime_type: null,
    created_at: new Date().toISOString(),
  }))

  const { data, error } = await supabase
    .from("portfolio_items")
    .insert(payload)
    .select(
      "id, talent_id, title, description, type, url, storage_path, mime_type, created_at"
    )

  if (error) {
    throw error
  }

  return data || []
}

export async function deleteTalentPortfolioItems(talentId) {
  if (!talentId) {
    return
  }

  const { data: rows, error: loadError } = await supabase
    .from("portfolio_items")
    .select("id, storage_path")
    .eq("talent_id", talentId)

  if (loadError) {
    throw loadError
  }

  const storagePaths = (rows || [])
    .map((row) => row.storage_path)
    .filter(Boolean)

  if (storagePaths.length > 0) {
    const { error: storageError } = await supabase.storage
      .from(TALENT_PORTFOLIO_BUCKET)
      .remove(storagePaths)

    if (storageError) {
      console.warn(
        "Nettoyage Storage du portfolio incomplet :",
        storageError
      )
    }
  }

  const { error: deleteError } = await supabase
    .from("portfolio_items")
    .delete()
    .eq("talent_id", talentId)

  if (deleteError) {
    throw deleteError
  }
}

export async function resolvePortfolioUrls(items = []) {
  const rows = Array.isArray(items) ? items : []
  const sanitizeLinks = (list) =>
    list.map((item) => (item?.storage_path ? item : { ...item, url: safeExternalUrl(item?.url) }))
  const paths = [...new Set(rows.map((item) => item?.storage_path).filter(Boolean))]
  if (paths.length === 0) return sanitizeLinks(rows)

  const { data, error } = await supabase.storage
    .from(TALENT_PORTFOLIO_BUCKET)
    .createSignedUrls(paths, 3600)

  if (error) {
    console.warn("Impossible de générer les URL du portfolio :", error)
    return sanitizeLinks(rows)
  }

  const signedUrls = new Map(
    (data || [])
      .filter((item) => item?.path && item?.signedUrl)
      .map((item) => [item.path, item.signedUrl])
  )

  return rows.map((item) => ({
    ...item,
    url: item?.storage_path
      ? safeExternalUrl(signedUrls.get(item.storage_path))
      : safeExternalUrl(item.url),
  }))
}