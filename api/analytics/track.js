const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
const ALLOWED_DEVICES = new Set(["phone", "computer", "tablet", "other"])

function json(res, status, body) {
  res.status(status).setHeader("Cache-Control", "no-store").json(body)
}

export default async function handler(req, res) {
  if (process.env.VERCEL_ENV && process.env.VERCEL_ENV !== "production") {\n    return json(res, 204, { ok: true, skipped: true })\n  }\n\n  if (req.method !== "POST") {
    res.setHeader("Allow", "POST")
    return json(res, 405, { error: "Method not allowed" })
  }

  const supabaseUrl = process.env.VITE_SUPABASE_URL
  const publishableKey = process.env.VITE_SUPABASE_PUBLISHABLE_KEY
  if (!supabaseUrl || !publishableKey) {
    return json(res, 503, { error: "Analytics endpoint is not configured" })
  }

  let body\n  try { body = typeof req.body === "string" ? JSON.parse(req.body) : req.body || {} }\n  catch { return json(res, 400, { error: "Invalid JSON body" }) }
  const { visitor_id: visitorId, session_id: sessionId, path, referrer_host: referrerHost, event_type: eventType } = body

  if (!UUID.test(String(visitorId || "")) || !UUID.test(String(sessionId || ""))) {
    return json(res, 400, { error: "Invalid analytics identifiers" })
  }
  if (typeof path !== "string" || !path.startsWith("/") || path.length > 300 || /[?#]/.test(path) || /^\/(admin|superadmin)(\/|$)/i.test(path)) {
    return json(res, 400, { error: "Invalid analytics path" })
  }
  if (!["page_view", "heartbeat"].includes(eventType)) {
    return json(res, 400, { error: "Invalid analytics event" })
  }

  const userAgent = String(req.headers["user-agent"] || "").slice(0, 500).toLowerCase()
  const device = /ipad|tablet|kindle|silk/.test(userAgent)
    ? "tablet"
    : /mobile|iphone|android/.test(userAgent)
      ? "phone"
      : /windows|macintosh|linux|cros/.test(userAgent)
        ? "computer"
        : "other"

  let safeReferrer = null
  if (typeof referrerHost === "string" && referrerHost.length <= 2048) {
    try {
      const parsed = new URL(referrerHost)
      if (parsed.protocol === "https:" || parsed.protocol === "http:") safeReferrer = parsed.hostname.toLowerCase().replace(/^www\./, "").slice(0, 180)
    } catch { /* Ignore invalid referrer */ }
  }

  const country = String(req.headers["x-vercel-ip-country"] || "UN").toUpperCase()
  const countryCode = /^[A-Z]{2}$/.test(country) ? country : "UN"

  try {
    const response = await fetch(`${supabaseUrl.replace(/\/$/, "")}/rest/v1/rpc/record_site_analytics`, {
      method: "POST",
      headers: {
        apikey: publishableKey,
        Authorization: `Bearer ${publishableKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        p_visitor_id: visitorId,
        p_session_id: sessionId,
        p_path: path,
        p_referrer_host: safeReferrer,
        p_device_type: ALLOWED_DEVICES.has(device) ? device : "other",
        p_country_code: countryCode,
        p_event_type: eventType,
      }),
    })
    if (!response.ok) {
      const detail = await response.text()
      return json(res, 502, { error: "Analytics storage failed", detail: detail.slice(0, 300) })
    }
    return json(res, 202, { ok: true })
  } catch {
    return json(res, 502, { error: "Analytics service unavailable" })
  }
}
