/** Page web à ouvrir pour une notification, ou null si elle ne mène nulle part. */
export function notificationTarget(notification, role) {
  const data = notification?.data || {}
  const type = String(notification?.type || "").toLowerCase()
  const manager = role === "manager"

  if (data.conversation_id) return `/messages?conversation=${encodeURIComponent(data.conversation_id)}`
  if (type === "team_invitation") return "/manager/team"
  if (data.request_id) return manager ? `/manager/requests/${encodeURIComponent(data.request_id)}` : "/client/requests"
  if (type.includes("subscription") || type.includes("payment")) return manager ? "/manager/subscription" : null
  if (type.includes("review") && data.talent_id) return `/talent/${encodeURIComponent(data.talent_id)}`
  if (type.includes("request")) return manager ? "/manager/requests" : "/client/requests"
  if (type.includes("message")) return "/messages"
  return null
}
