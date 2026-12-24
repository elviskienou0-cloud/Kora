import assert from "node:assert/strict"
import test from "node:test"

import { runSecurityScan } from "../../supabase/functions/_shared/security-scan.js"

const NOW = Date.parse("2026-12-24T12:00:00Z")
const at = (minutes) => new Date(NOW - minutes * 60_000).toISOString()

/** Faux client Supabase en mémoire, avec les seuls filtres utilisés par l'analyse. */
function fakeAdmin(tables, { fail } = {}) {
  return {
    from(table) {
      tables[table] ||= []
      const filters = []
      let action = () => ({ data: tables[table].filter((row) => filters.every((keep) => keep(row))), error: null })
      const query = {
        select: () => query, order: () => query, range: () => query,
        eq: (key, value) => { filters.push((row) => row[key] === value); return query },
        in: (key, values) => { filters.push((row) => values.includes(row[key])); return query },
        gte: (key, value) => { filters.push((row) => row[key] >= value); return query },
        insert: (rows) => { action = () => { tables[table].push(...rows.map((row, i) => ({ id: `n${tables[table].length + i}`, created_at: at(0), ...row }))); return { error: null } }; return query },
        update: (patch) => { action = () => { tables[table].filter((row) => filters.every((keep) => keep(row))).forEach((row) => Object.assign(row, patch)); return { error: null } }; return query },
        upsert: (row) => { action = () => { tables[table] = [...tables[table].filter((item) => item.key !== row.key), row]; return { error: null } }; return query },
        then: (resolve) => resolve(fail === table ? { data: null, error: { message: "panne" } } : action()),
      }
      return query
    },
  }
}

const base = () => ({
  profiles: [{ id: "ceo", name: "Aurèle", role: "dan", is_suspended: false, preferences: {}, created_at: at(60 * 24 * 90) }, { id: "u1", name: "Awa", role: "manager", created_at: at(60 * 24 * 40) }],
  payments: [{ id: "faux", user_id: "u1", amount: 2500, status: "paid", metadata: {}, created_at: at(30) }],
})

test("prévient une seule fois, par notification et par email", async () => {
  const tables = base()
  const emails = []
  const scan = () => runSecurityScan({ admin: fakeAdmin(tables), now: NOW, sendEmail: async (owner, alerts) => emails.push([owner.id, alerts.map((alert) => alert.key)]) })
  assert.deepEqual(await scan(), { alerts: 1, notified: 1, emails_sent: 1, emails_failed: 0 })
  assert.deepEqual(await scan(), { alerts: 1, notified: 0, emails_sent: 0, emails_failed: 0 })
  assert.deepEqual(emails, [["ceo", ["payment-origin:faux"]]])
  assert.match(tables.notifications[0].message, /^Awa, 2500 FCFA/)
  assert.equal(tables.app_settings.length, 1)
  assert.equal(tables.app_settings[0].is_public, false)
})

test("email en panne : la notification existe et l'email repart au passage suivant", async () => {
  const tables = base()
  let broken = true
  const scan = () => runSecurityScan({ admin: fakeAdmin(tables), now: NOW, sendEmail: async () => { if (broken) throw new Error("panne") } })
  assert.equal((await scan()).emails_failed, 1)
  broken = false
  assert.deepEqual(await scan(), { alerts: 1, notified: 0, emails_sent: 1, emails_failed: 0 })
  assert.equal((await scan()).emails_sent, 0)
})

test("alerte classée ou ancienne : silence", async () => {
  const silent = async (tables) => runSecurityScan({ admin: fakeAdmin(tables), now: NOW, sendEmail: async () => assert.fail("aucun email attendu") })
  const seen = base()
  seen.profiles[0].preferences = { security_seen: { "payment-origin:faux": at(1) } }
  assert.equal((await silent(seen)).notified, 0)
  const old = base()
  old.payments[0].created_at = at(60 * 24 * 5)
  assert.equal((await silent(old)).notified, 0)
})

test("lecture impossible : l'analyse échoue au lieu d'annoncer que tout va bien", async () => {
  const tables = base()
  await assert.rejects(runSecurityScan({ admin: fakeAdmin(tables, { fail: "admin_audit_logs" }), now: NOW, sendEmail: async () => {} }), /admin_audit_logs/)
  assert.equal(tables.app_settings, undefined)
})
