import assert from "node:assert/strict"
import { createHash } from "node:crypto"
import test from "node:test"

import { countPasswordBreaches } from "../../src/lib/pwnedPassword.js"

const PASSWORD = "Ouagadougou2024"
const HASH = createHash("sha1").update(PASSWORD).digest("hex").toUpperCase()

async function withFetch(fake, run) {
  const real = globalThis.fetch
  globalThis.fetch = fake
  try { return await run() } finally { globalThis.fetch = real }
}

test("reconnaît un mot de passe fuité en n'envoyant que 5 caractères de l'empreinte", async () => {
  const urls = []
  const count = await withFetch(async (url) => {
    urls.push(url)
    return new Response(`${"0".repeat(35)}:0\r\n${HASH.slice(5)}:42\r\n`)
  }, () => countPasswordBreaches(PASSWORD))
  assert.equal(count, 42)
  assert.deepEqual(urls, [`https://api.pwnedpasswords.com/range/${HASH.slice(0, 5)}`])
})

test("accepte un mot de passe absent des fuites et ne bloque pas si le service est en panne", async () => {
  assert.equal(await withFetch(async () => new Response(`${"0".repeat(35)}:0`), () => countPasswordBreaches(PASSWORD)), 0)
  assert.equal(await withFetch(async () => new Response("", { status: 503 }), () => countPasswordBreaches(PASSWORD)), null)
  assert.equal(await withFetch(async () => { throw new TypeError("réseau") }, () => countPasswordBreaches(PASSWORD)), null)
})
