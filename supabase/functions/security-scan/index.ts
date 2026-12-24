import { createClient } from "https://esm.sh/@supabase/supabase-js@2"
import { runSecurityScan } from "../_shared/security-scan.js"

type Alert = { key: string; level: string; title: string; detail: string; advice: string; at: string }

const EMAIL_FROM = Deno.env.get("KORA_EMAIL_FROM") || "KORA <no-reply@auth.koratalent.online>"
const LEVELS: Record<string, string> = { critical: "Critique", high: "Élevée", medium: "À vérifier" }

function json(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } })
}

function getServiceKey(): string | null {
  const raw = Deno.env.get("SUPABASE_SECRET_KEYS")
  if (raw) {
    try {
      const parsed = JSON.parse(raw)
      if (typeof parsed?.default === "string" && parsed.default.trim()) return parsed.default
    } catch {
      console.error("SUPABASE_SECRET_KEYS is not valid JSON")
    }
  }
  return Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || null
}

function constantTimeEqual(left: string, right: string): boolean {
  const encoder = new TextEncoder()
  const a = encoder.encode(left)
  const b = encoder.encode(right)
  if (a.length !== b.length) return false
  let difference = 0
  for (let index = 0; index < a.length; index += 1) difference |= a[index] ^ b[index]
  return difference === 0
}

const escapeHtml = (value: unknown) => String(value ?? "").replace(/[&<>"']/g, (character) => `&#${character.charCodeAt(0)};`)

function emailHtml(alerts: Alert[]) {
  const items = alerts.map((alert) => {
    const date = new Date(alert.at).toLocaleString("fr-FR", { dateStyle: "long", timeStyle: "short", timeZone: "Africa/Ouagadougou" })
    return `<li style="margin:0 0 18px"><strong>${escapeHtml(LEVELS[alert.level] || alert.level)} : ${escapeHtml(alert.title)}</strong><br>${escapeHtml(alert.detail)}<br>${escapeHtml(alert.advice)}<br><small>${escapeHtml(date)}</small></li>`
  }).join("")
  return `<!doctype html><html lang="fr"><body style="margin:0;padding:24px;background:#f5f5f5;font-family:Arial,sans-serif;color:#171717"><main style="max-width:600px;margin:auto;padding:28px;background:#fff;border-radius:12px"><p style="font-size:22px;font-weight:700">KORA</p><h1 style="font-size:20px">Alerte de sécurité</h1><ul style="padding-left:18px;line-height:1.5">${items}</ul><p>Ouvrez l'espace CEO, page Sécurité, pour vérifier. Cet email ne vous demandera jamais votre mot de passe.</p></main></body></html>`
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "Méthode non autorisée." }, 405)
  const expected = Deno.env.get("KORA_SUBSCRIPTION_CRON_SECRET")
  const received = req.headers.get("x-kora-cron-secret")
  if (!expected || !received || !constantTimeEqual(received, expected)) return json({ error: "Accès non autorisé." }, 401)

  try {
    const url = Deno.env.get("SUPABASE_URL")
    const key = getServiceKey()
    if (!url || !key) throw new Error("Configuration serveur Supabase incomplète.")
    const admin = createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } })

    const sendEmail = async (owner: { id: string }, alerts: Alert[]) => {
      const resendKey = Deno.env.get("RESEND_API_KEY")
      if (!resendKey) throw new Error("RESEND_API_KEY manquante")
      const { data, error } = await admin.auth.admin.getUserById(owner.id)
      if (error || !data?.user?.email) throw new Error("Adresse email introuvable")
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${resendKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          from: EMAIL_FROM, to: [data.user.email],
          subject: alerts.length > 1 ? `KORA : ${alerts.length} alertes de sécurité` : `KORA : ${alerts[0].title}`,
          html: emailHtml(alerts),
        }),
      })
      if (!response.ok) {
        console.error("Security email refused", response.status)
        throw new Error("Email refusé")
      }
    }

    return json({ success: true, ...(await runSecurityScan({ admin, sendEmail })) })
  } catch (error) {
    console.error("KORA security scan failed:", error instanceof Error ? error.message : "unknown")
    return json({ success: false, error: "L'analyse a échoué." }, 500)
  }
})
