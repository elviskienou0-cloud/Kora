// Pré-rendu de la landing après `vite build` (site web uniquement).
//
// dist/index.html reçoit une copie HTML statique de la landing, affichée avant
// le chargement du JavaScript (3G, Android d'entrée de gamme), avec ses propres
// balises title / description / Open Graph. La coquille d'origine devient
// dist/app.html, servie pour toutes les autres routes (voir vercel.json).
// L'APK (VITE_KORA_TARGET=mobile, `npx vite build`) n'est pas concerné.

import { readFile, rm, writeFile } from "node:fs/promises"
import path from "node:path"
import { pathToFileURL } from "node:url"
import { build, loadEnv } from "vite"

const root = process.cwd()
const dist = path.join(root, "dist")
const ssrOut = path.join(root, "node_modules", ".kora-prerender")
const env = { ...loadEnv("production", root, "VITE_"), ...process.env }

if (env.VITE_KORA_TARGET === "mobile") {
  console.log("Pré-rendu de la landing ignoré (build mobile).")
  process.exit(0)
}

const SITE = "https://www.koratalent.online"
const META = {
  title: "KORA | Gérez vos talents et leurs demandes de réservation, essai gratuit 30 jours",
  description: "Managers de talents au Burkina Faso : une fiche pro par talent, un lien à partager et les demandes de réservation au même endroit. 0 % de commission, 30 jours gratuits.",
  image: `${SITE}/og-kora.png`,
}

// Formules lues en base au moment du build (lecture publique autorisée par RLS
// pour les formules actives). L'application les relit ensuite en direct.
async function fetchPlans() {
  const url = env.VITE_SUPABASE_URL
  const key = env.VITE_SUPABASE_PUBLISHABLE_KEY
  if (!url || !key || url.includes("x.supabase.co")) return []
  try {
    const response = await fetch(`${url}/rest/v1/plans?select=id,name,price,talent_limit,trial_days,features&is_active=eq.true`, {
      headers: { apikey: key, Authorization: `Bearer ${key}` },
    })
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    return await response.json()
  } catch (error) {
    console.warn("Pré-rendu : formules indisponibles, section des prix sans cartes.", error.message)
    return []
  }
}

function escapeAttr(value) {
  return value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;")
}

function setMeta(html, attr, name, value) {
  const pattern = new RegExp(`(<meta\\s+${attr}="${name}"\\s+content=")[^"]*(")`)
  if (!pattern.test(html)) throw new Error(`Balise ${attr}="${name}" introuvable dans index.html`)
  return html.replace(pattern, `$1${escapeAttr(value)}$2`)
}

await build({
  configFile: path.join(root, "vite.config.js"),
  logLevel: "warn",
  build: { ssr: "src/pages/landing/prerender.jsx", outDir: ssrOut, emptyOutDir: true },
})

const { render } = await import(pathToFileURL(path.join(ssrOut, "prerender.js")).href)
const plans = await fetchPlans()
const markup = render(plans)

const shell = await readFile(path.join(dist, "index.html"), "utf8")
await writeFile(path.join(dist, "app.html"), shell)

let page = shell.replace('<div id="root"></div>', `<div id="kl-prerender">${markup}</div>\n    <div id="root"></div>`)
if (page === shell) throw new Error('<div id="root"></div> introuvable dans dist/index.html')
page = page.replace(/<title>[^<]*<\/title>/, `<title>${META.title}</title>`)
page = setMeta(page, "name", "description", META.description)
page = setMeta(page, "property", "og:title", META.title)
page = setMeta(page, "property", "og:description", META.description)
page = setMeta(page, "property", "og:image", META.image)
page = setMeta(page, "property", "og:image:type", "image/png")
page = setMeta(page, "name", "twitter:title", META.title)
page = setMeta(page, "name", "twitter:description", META.description)
page = setMeta(page, "name", "twitter:image", META.image)
await writeFile(path.join(dist, "index.html"), page)
await rm(ssrOut, { recursive: true, force: true })

console.log(`Landing pré-rendue : ${Math.round(Buffer.byteLength(page) / 1024)} Ko HTML, ${plans.length} formule(s).`)
