import { detectThreats } from "./security-rules.js"

const DAY = 86_400_000
const PAGE = 1000
const MAX_PAGES = 20
// La règle la plus longue porte sur 7 jours. Seules les alertes récentes préviennent.
const WINDOW = 8 * DAY
const NOTIFY_WINDOW = 2 * DAY
const EMAIL_LEVELS = ["critical", "high"]

async function readAll(admin, table, columns, refine = (query) => query) {
  const rows = []
  for (let page = 0; page < MAX_PAGES; page += 1) {
    const { data, error } = await refine(admin.from(table).select(columns))
      .order("created_at", { ascending: false }).order("id").range(page * PAGE, page * PAGE + PAGE - 1)
    if (error) throw new Error(`${table}: ${error.message}`)
    rows.push(...(data || []))
    if ((data || []).length < PAGE) break
  }
  return rows
}

/**
 * Analyse les traces, crée une notification par nouvelle alerte et envoie un email
 * pour les plus graves. Une alerte déjà notifiée ou classée n'est jamais répétée.
 */
export async function runSecurityScan({ admin, sendEmail, now = Date.now() }) {
  const since = (query) => query.gte("created_at", new Date(now - WINDOW).toISOString())
  const [logins, audit, admins, signups, payments, messages, requests, reviews, reports] = await Promise.all([
    readAll(admin, "admin_login_events", "id,user_id,event,user_agent,ip,created_at"),
    readAll(admin, "admin_audit_logs", "id,actor_id,action,metadata,created_at", since),
    readAll(admin, "profiles", "id,name,role,is_suspended,preferences,created_at", (query) => query.in("role", ["admin", "dan"])),
    readAll(admin, "profiles", "id,created_at", since),
    readAll(admin, "payments", "id,user_id,amount,status,validated_by,metadata,paid_at,created_at", since),
    readAll(admin, "messages", "id,sender_id,created_at", since),
    readAll(admin, "requests", "id,client_id,created_at", since),
    readAll(admin, "reviews", "id,reviewer_id,client_id,created_at", since),
    readAll(admin, "reports", "id,target_type,target_id,created_at", since),
  ])
  const data = { logins, audit, admins, signups, payments, messages, requests, reviews, reports }

  const names = new Map(admins.map((row) => [row.id, row.name || "Compte sans nom"]))
  const others = [...new Set([
    ...detectThreats(data, { names: { get: (id) => id }, now }).map((alert) => alert.query),
    ...payments.map((row) => row.user_id),
  ])].filter((id) => id && !names.has(id)).slice(0, 300)
  if (others.length) {
    const { data: rows, error } = await admin.from("profiles").select("id,name").in("id", others)
    if (error) throw new Error(`profiles: ${error.message}`)
    for (const row of rows || []) names.set(row.id, row.name || "Compte sans nom")
  }

  const alerts = detectThreats(data, { names, now }).filter((alert) => now - new Date(alert.at).getTime() <= NOTIFY_WINDOW)
  const owners = admins.filter((row) => row.role === "dan" && !row.is_suspended)
  const result = { alerts: alerts.length, notified: 0, emails_sent: 0, emails_failed: 0 }

  for (const owner of owners) {
    if (!alerts.length) break
    const seen = owner.preferences?.security_seen || {}
    const { data: known, error } = await admin.from("notifications").select("id,data")
      .eq("user_id", owner.id).eq("type", "security").gte("created_at", new Date(now - WINDOW).toISOString())
    if (error) throw new Error(`notifications: ${error.message}`)
    const existing = new Map((known || []).map((row) => [row.data?.security_key, row]))

    const fresh = alerts.filter((alert) => !seen[alert.key] && !existing.has(alert.key))
    const retry = alerts.filter((alert) => !seen[alert.key] && existing.get(alert.key)?.data?.email === "failed")
    const toEmail = [...fresh.filter((alert) => EMAIL_LEVELS.includes(alert.level)), ...retry]

    let email = "none"
    if (toEmail.length) {
      try {
        await sendEmail(owner, toEmail)
        email = "sent"
        result.emails_sent += 1
      } catch {
        email = "failed"
        result.emails_failed += 1
      }
    }

    if (fresh.length) {
      const { error: insertError } = await admin.from("notifications").insert(fresh.map((alert) => ({
        user_id: owner.id, type: "security", title: alert.title, message: `${alert.detail} ${alert.advice}`, is_read: false,
        data: { security_key: alert.key, level: alert.level, email: EMAIL_LEVELS.includes(alert.level) ? email : "none" },
      })))
      if (insertError) throw new Error(`notifications: ${insertError.message}`)
      result.notified += fresh.length
    }
    if (email === "sent") {
      for (const alert of retry) {
        const row = existing.get(alert.key)
        await admin.from("notifications").update({ data: { ...row.data, email: "sent" } }).eq("id", row.id)
      }
    }
  }

  // Trace du passage : la page Sécurité signale si l'analyse automatique s'arrête.
  const { error: stateError } = await admin.from("app_settings").upsert({
    key: "security_last_scan", value: { at: new Date(now).toISOString(), ...result }, description: "Dernière analyse de sécurité automatique", is_public: false,
  }, { onConflict: "key" })
  if (stateError) throw new Error(`app_settings: ${stateError.message}`)
  return result
}
