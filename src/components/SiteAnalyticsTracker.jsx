import { useEffect, useRef, useState } from "react"
import { useLocation } from "react-router-dom"
import { ADMIN_HOME } from "@/lib/adminRoutes.js"

const CONSENT_COOKIE = "kora_cookie_consent"
const VISITOR_KEY = "kora.analytics.visitor"
const SESSION_KEY = "kora.analytics.session"

function hasAnalyticsConsent() {
  if (typeof document === "undefined") return false
  const row = document.cookie.split("; ").find((item) => item.startsWith(`${CONSENT_COOKIE}=`))
  if (!row) return false
  try {
    return JSON.parse(decodeURIComponent(row.slice(CONSENT_COOKIE.length + 1)))?.analytics === true
  } catch {
    return false
  }
}

function getIdentifier(storage, key) {
  try {
    let value = storage.getItem(key)
    if (!value) {
      value = crypto.randomUUID()
      storage.setItem(key, value)
    }
    return value
  } catch {
    return null
  }
}

function sendEvent(payload) {
  fetch("/api/analytics/track", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    keepalive: true,
  }).catch(() => {})
}

function getReferrer() {
  try { return document.referrer || null } catch { return null }
}

export default function SiteAnalyticsTracker() {
  const { pathname } = useLocation()
  const [allowed, setAllowed] = useState(hasAnalyticsConsent)
  const lastPageRef = useRef("")

  useEffect(() => {
    const syncConsent = (event) => setAllowed(event.detail?.analytics === true)
    window.addEventListener("kora-cookie-consent", syncConsent)
    return () => window.removeEventListener("kora-cookie-consent", syncConsent)
  }, [])

  useEffect(() => {
    if (!allowed || pathname === ADMIN_HOME || pathname.startsWith(`${ADMIN_HOME}/`)) return undefined

    const visitorId = getIdentifier(window.localStorage, VISITOR_KEY)
    const sessionId = getIdentifier(window.sessionStorage, SESSION_KEY)
    if (!visitorId || !sessionId) return undefined

    const payload = {
      visitor_id: visitorId,
      session_id: sessionId,
      path: pathname || "/",
      referrer_host: getReferrer(),
    }

    if (lastPageRef.current !== pathname) {
      lastPageRef.current = pathname
      sendEvent({ ...payload, event_type: "page_view" })
    }

    const heartbeat = () => {
      if (document.visibilityState === "visible") sendEvent({ ...payload, event_type: "heartbeat" })
    }
    const interval = window.setInterval(heartbeat, 30_000)
    return () => window.clearInterval(interval)
  }, [allowed, pathname])

  return null
}
