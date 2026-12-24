// Règles de détection partagées par la page Sécurité et l'analyse automatique.
// Fonctions pures : elles lisent des traces et renvoient des alertes, sans rien modifier.

const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

export const LEVELS = ["critical", "high", "medium"]

export const THRESHOLDS = {
  logins: { count: 5, within: 15 * MINUTE },
  deletions: { count: 5, within: 10 * MINUTE },
  suspensions: { count: 5, within: 10 * MINUTE },
  messages: { count: 30, within: 5 * MINUTE },
  requests: { count: 10, within: HOUR },
  signups: { count: 10, within: 10 * MINUTE },
  reviews: { count: 5, within: HOUR },
  failedPayments: { count: 5, within: HOUR },
  reports: { count: 3, within: 7 * DAY },
}

const time = (row, field = "created_at") => new Date(row[field]).getTime()

export function deviceOf(agent = "") {
  if (/android/i.test(agent)) return "Android"
  if (/iphone|ipad/i.test(agent)) return "iPhone / iPad"
  if (/windows/i.test(agent)) return "Windows"
  if (/mac os/i.test(agent)) return "Mac"
  if (/linux|x11/i.test(agent)) return "Linux"
  return "Appareil inconnu"
}

/**
 * Réseau approximatif d'une adresse. Les opérateurs mobiles changent l'adresse à
 * chaque connexion : comparer l'adresse exacte donnerait une alerte par jour.
 */
export function networkOf(ip) {
  const value = String(ip || "").split("/")[0]
  if (!value) return ""
  if (value.includes(":")) return value.split(":").slice(0, 2).join(":")
  return value.split(".").slice(0, 2).join(".")
}

function groupBy(rows, keyOf) {
  const groups = new Map()
  for (const row of rows) {
    const key = keyOf(row)
    if (key == null) continue
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key).push(row)
  }
  return groups
}

/** Rafales : au moins `count` événements dans une fenêtre de `within` ms, regroupées. */
export function bursts(rows, { count, within }) {
  const sorted = [...rows].sort((a, b) => time(a) - time(b))
  const found = []
  let current = null
  for (let end = count - 1; end < sorted.length; end += 1) {
    const start = end - count + 1
    if (time(sorted[end]) - time(sorted[start]) > within) continue
    if (current && start <= current.end) current.end = end
    else {
      current = { start, end }
      found.push(current)
    }
  }
  return found.map(({ start, end }) => sorted.slice(start, end + 1))
}

function adminLoginAlerts({ logins = [], people }) {
  const alerts = []
  for (const [userId, rows] of groupBy(logins, (row) => row.user_id)) {
    const sorted = [...rows].sort((a, b) => time(a) - time(b))
    const devices = new Set()
    const networks = new Set()
    sorted.forEach((row, index) => {
      const device = deviceOf(row.user_agent)
      const network = networkOf(row.ip)
      const newDevice = !devices.has(device)
      const newNetwork = network && !networks.has(network)
      // La toute première connexion connue sert de référence.
      if (index > 0 && (newDevice || newNetwork)) {
        const both = newDevice && newNetwork
        if (both || newDevice) {
          alerts.push({
            key: `login-new:${row.id}`, level: both ? "high" : "medium", at: row.created_at, view: "securite",
            title: both ? "Connexion admin depuis un appareil et un réseau jamais vus" : "Connexion admin depuis un nouvel appareil",
            detail: `${people(userId)}, ${device}${row.ip ? `, adresse ${row.ip}` : ""}.`,
            advice: "Si ce n'est pas vous, fermez les autres sessions puis changez le mot de passe.",
          })
        }
      }
      devices.add(device)
      if (network) networks.add(network)
    })
    for (const burst of bursts(sorted.filter((row) => row.event === "password"), THRESHOLDS.logins)) {
      alerts.push({
        key: `login-burst:${burst[0].id}`, level: "medium", at: burst.at(-1).created_at, view: "securite",
        title: "Connexions admin répétées", detail: `${people(userId)} : ${burst.length} connexions rapprochées.`,
        advice: "Normal pendant un test. Sinon, quelqu'un utilise peut-être ce compte.",
      })
    }
  }
  return alerts
}

function adminActionAlerts({ audit = [], people }) {
  const alerts = []
  const byActor = (action) => groupBy(audit.filter((row) => row.action === action), (row) => row.actor_id || "inconnu")

  for (const [action, threshold, title] of [
    ["user.delete", THRESHOLDS.deletions, "Suppressions de comptes en série"],
    ["user.suspend", THRESHOLDS.suspensions, "Suspensions de comptes en série"],
  ]) {
    for (const [actor, rows] of byActor(action)) {
      for (const burst of bursts(rows, threshold)) {
        alerts.push({
          key: `${action}:${burst[0].id}`, level: "high", at: burst.at(-1).created_at, view: "logs", title,
          detail: `${burst.length} comptes touchés par ${people(actor)}.`,
          advice: "Vérifiez que cette personne a bien fait ces actions.",
        })
      }
    }
  }

  for (const row of audit) {
    const key = row.metadata?.key
    const off = String(row.metadata?.value) === "false"
    if (row.action === "update_setting" && key === "admin_mfa_required" && off) {
      alerts.push({ key: `mfa-off:${row.id}`, level: "high", at: row.created_at, view: "settings", title: "Double vérification des admins désactivée", detail: `Par ${people(row.actor_id)}.`, advice: "Réactivez-la si vous n'êtes pas à l'origine de ce changement." })
    }
    if (row.action === "admin.invite" || row.action === "admin.permission_update") {
      alerts.push({ key: `admin-rights:${row.id}`, level: "medium", at: row.created_at, view: "administrators", title: row.action === "admin.invite" ? "Nouvel administrateur invité" : "Droits d'un administrateur modifiés", detail: `Par ${people(row.actor_id)}.`, advice: "Vérifiez la liste des administrateurs." })
    }
    if (row.action === "mon_coeur.coupe_circuit") {
      alerts.push({ key: `mon-coeur:${row.id}`, level: "high", at: row.created_at, view: "logs", title: "Mon Cœur a coupé son accès à KORA", detail: "Le coupe-circuit a été déclenché.", advice: "Vérifiez dans Mon Cœur ce qui l'a provoqué." })
    }
  }
  return alerts
}

function adminAccountAlerts({ admins = [], now }) {
  const alerts = []
  for (const admin of admins) {
    if (now - time(admin) < 7 * DAY) {
      alerts.push({ key: `admin-new:${admin.id}`, level: "high", at: admin.created_at, view: "administrators", title: "Compte administrateur récent", detail: `${admin.name || "Compte sans nom"} a moins de 7 jours et des droits d'administration.`, advice: "Suspendez ce compte si vous ne le connaissez pas." })
    }
  }
  const owners = admins.filter((admin) => admin.role === "dan" && !admin.is_suspended)
  if (owners.length > 1) {
    const last = [...owners].sort((a, b) => time(b) - time(a))[0]
    alerts.push({ key: `owners:${owners.map((owner) => owner.id).sort().join(",")}`, level: "critical", at: last.created_at, view: "administrators", title: "Plusieurs comptes CEO existent", detail: `${owners.length} comptes ont tous les droits sur KORA.`, advice: "Un seul compte devrait avoir ce rôle. Retirez les autres." })
  }
  return alerts
}

function paymentAlerts({ payments = [], people }) {
  const alerts = []
  for (const row of payments) {
    if (!["paid", "approved"].includes(row.status)) continue
    const mode = String(row.metadata?.validation_mode || "")
    // Les deux seuls chemins légitimes laissent une trace : SasPay ou un administrateur.
    if (!row.validated_by && !row.metadata?.saspay_event_id && !mode.startsWith("automatic_saspay")) {
      alerts.push({ key: `payment-origin:${row.id}`, level: "critical", at: row.paid_at || row.created_at, view: "payments", title: "Paiement confirmé sans origine connue", detail: `${people(row.user_id)}, ${row.amount} FCFA. Ni SasPay ni un administrateur ne l'a validé.`, advice: "Comparez avec votre compte SasPay avant de laisser l'abonnement actif." })
    }
  }
  const failed = payments.filter((row) => ["failed", "rejected", "cancelled"].includes(row.status))
  for (const [userId, rows] of groupBy(failed, (row) => row.user_id)) {
    for (const burst of bursts(rows, THRESHOLDS.failedPayments)) {
      alerts.push({ key: `payment-fail:${burst[0].id}`, level: "medium", at: burst.at(-1).created_at, view: "payments", title: "Paiements échoués en série", detail: `${people(userId)} : ${burst.length} échecs rapprochés.`, advice: "Contactez cette personne, ou suspendez le compte si elle est inconnue." })
    }
  }
  return alerts
}

function floodAlerts({ messages = [], requests = [], reviews = [], signups = [], reports = [], people }) {
  const alerts = []
  const flood = (rows, keyOf, threshold, make) => {
    for (const [key, group] of groupBy(rows, keyOf)) {
      for (const burst of bursts(group, threshold)) alerts.push(make(key, burst))
    }
  }
  flood(messages, (row) => row.sender_id, THRESHOLDS.messages, (id, burst) => ({
    key: `messages:${burst[0].id}`, level: "high", at: burst.at(-1).created_at, view: "users", query: people(id), title: "Envoi massif de messages",
    detail: `${people(id)} : ${burst.length} messages en rafale.`, advice: "Probable spam ou robot. Suspendez le compte si besoin.",
  }))
  flood(requests, (row) => row.client_id, THRESHOLDS.requests, (id, burst) => ({
    key: `requests:${burst[0].id}`, level: "medium", at: burst.at(-1).created_at, view: "users", query: people(id), title: "Demandes de réservation en série",
    detail: `${people(id)} : ${burst.length} demandes rapprochées.`, advice: "Vérifiez que ces demandes sont sérieuses.",
  }))
  flood(reviews, (row) => row.reviewer_id || row.client_id, THRESHOLDS.reviews, (id, burst) => ({
    key: `reviews:${burst[0].id}`, level: "medium", at: burst.at(-1).created_at, view: "reviews", title: "Avis déposés en série",
    detail: `${people(id)} : ${burst.length} avis rapprochés.`, advice: "Masquez les avis qui semblent faux.",
  }))
  for (const burst of bursts(signups, THRESHOLDS.signups)) {
    alerts.push({ key: `signups:${burst[0].id}`, level: "high", at: burst.at(-1).created_at, view: "users", title: "Vague d'inscriptions", detail: `${burst.length} comptes créés en quelques minutes.`, advice: "Normal après une publicité. Sinon, ce sont peut-être de faux comptes." })
  }
  flood(reports, (row) => row.target_id && `${row.target_type}:${row.target_id}`, THRESHOLDS.reports, (_, burst) => ({
    key: `reports:${burst[0].id}`, level: "medium", at: burst.at(-1).created_at, view: "moderation", title: "Même élément signalé plusieurs fois",
    detail: `${burst.length} signalements en 7 jours sur le même élément.`, advice: "Traitez ces signalements en premier.",
  }))
  return alerts
}

/** Toutes les alertes, des plus graves aux moins graves puis des plus récentes aux plus anciennes. */
export function detectThreats(data, { names = new Map(), now = Date.now() } = {}) {
  const people = (id) => names.get(id) || "Compte inconnu"
  const input = { ...data, people, now }
  return [
    ...adminLoginAlerts(input), ...adminActionAlerts(input), ...adminAccountAlerts(input), ...paymentAlerts(input), ...floodAlerts(input),
  ].sort((a, b) => LEVELS.indexOf(a.level) - LEVELS.indexOf(b.level) || new Date(b.at) - new Date(a.at))
}
