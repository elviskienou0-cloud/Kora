import assert from "node:assert/strict"
import test from "node:test"

import { bursts, detectThreats, networkOf } from "../../src/lib/securityRules.js"

const NOW = Date.parse("2026-12-24T12:00:00Z")
const at = (minutes) => new Date(NOW - minutes * 60_000).toISOString()
const WINDOWS = "Mozilla/5.0 (Windows NT 10.0; Win64; x64)"
const ANDROID = "Mozilla/5.0 (Linux; Android 10; K)"
const names = new Map([["ceo", "Aurèle"], ["u1", "Awa"]])
const run = (data) => detectThreats(data, { names, now: NOW })
const series = (count, step, make) => Array.from({ length: count }, (_, i) => ({ id: `e${i}`, created_at: at(1000 - i * step), ...make }))

test("aucune trace, aucune alerte", () => assert.deepEqual(run({}), []))

test("changer d'adresse chez le même opérateur ne déclenche rien", () => {
  const logins = [["102.180.1.1", 500], ["102.180.77.9", 300], ["102.23.4.4", 100]].map(([ip, m], i) => ({ id: i, user_id: "ceo", event: "password", user_agent: WINDOWS, ip, created_at: at(m) }))
  assert.deepEqual(run({ logins }), [])
})

test("appareil et réseau jamais vus : alerte élevée, une seule fois", () => {
  const logins = [
    { id: 1, user_id: "ceo", event: "password", user_agent: WINDOWS, ip: "102.180.1.1", created_at: at(900) },
    { id: 2, user_id: "ceo", event: "password", user_agent: ANDROID, ip: "45.9.1.1", created_at: at(500) },
    { id: 3, user_id: "ceo", event: "password", user_agent: ANDROID, ip: "45.9.8.8", created_at: at(100) },
  ]
  const alerts = run({ logins })
  assert.deepEqual(alerts.map((alert) => [alert.key, alert.level]), [["login-new:2", "high"]])
})

test("rafales : le seuil exact compte, et une longue rafale reste une seule alerte", () => {
  assert.equal(bursts(series(4, 1, {}), { count: 5, within: 600_000 }).length, 0)
  assert.equal(bursts(series(5, 1, {}), { count: 5, within: 600_000 }).length, 1)
  const long = bursts(series(40, 1, {}), { count: 5, within: 600_000 })
  assert.equal(long.length, 1)
  assert.equal(long[0].length, 40)
  assert.equal(bursts(series(10, 30, {}), { count: 5, within: 600_000 }).length, 0)
})

test("suppressions en série et double vérification désactivée", () => {
  const audit = [
    ...series(6, 1, { action: "user.delete", actor_id: "ceo", metadata: {} }),
    { id: "s1", action: "update_setting", actor_id: "ceo", created_at: at(5), metadata: { key: "admin_mfa_required", value: false } },
    { id: "s2", action: "update_setting", actor_id: "ceo", created_at: at(4), metadata: { key: "maintenance_mode", value: false } },
  ]
  assert.deepEqual(run({ audit }).map((alert) => alert.key).sort(), ["mfa-off:s1", "user.delete:e0"])
})

test("paiement confirmé : seules SasPay et la validation admin sont légitimes", () => {
  const base = { user_id: "u1", amount: 2500, status: "paid", created_at: at(10) }
  const alerts = run({ payments: [
    { ...base, id: "ok1", metadata: { saspay_event_id: "evt", validation_mode: "automatic_saspay_webhook" } },
    { ...base, id: "ok2", validated_by: "ceo", metadata: {} },
    { ...base, id: "faux", metadata: { source: "kora_subscription" } },
    { ...base, id: "attente", status: "pending", metadata: {} },
  ] })
  assert.deepEqual(alerts.map((alert) => [alert.key, alert.level]), [["payment-origin:faux", "critical"]])
})

test("second compte CEO et administrateur récent", () => {
  const admins = [{ id: "ceo", name: "Aurèle", role: "dan", created_at: at(60 * 24 * 90) }, { id: "x", name: "Intrus", role: "dan", created_at: at(30) }]
  assert.deepEqual(run({ admins }).map((alert) => alert.level), ["critical", "high"])
  assert.deepEqual(run({ admins: [admins[0], { ...admins[1], is_suspended: true, created_at: at(60 * 24 * 30) }] }), [])
})

test("spam, inscriptions en masse et signalements répétés", () => {
  const alerts = run({
    messages: series(30, 0.1, { sender_id: "u1" }),
    signups: series(12, 0.5, {}),
    reports: series(3, 60, { target_type: "talent", target_id: "t1" }),
  })
  assert.deepEqual(alerts.map((alert) => alert.key).sort(), ["messages:e0", "reports:e0", "signups:e0"])
})

test("réseau : IPv4, masque et IPv6", () => {
  assert.equal(networkOf("102.180.4.5/32"), "102.180")
  assert.equal(networkOf("2001:db8:1::1"), "2001:db8")
  assert.equal(networkOf(null), "")
})
