#!/usr/bin/env node
// Prépare et signe la partie web de l'app pour les mises à jour sans réinstallation.
//
//   node scripts/app-bundle.mjs stamp <dossier> <canal>
//     écrit <dossier>/kora-bundle.json (version + canal), lu par l'app native.
//   node scripts/app-bundle.mjs pack <dossier> <canal> <dossier-sortie>
//     crée bundle-<canal>-<version>.zip et manifest-<canal>.json signé.
//     La clé privée (PEM, ECDSA P-256) vient de la variable KORA_UPDATE_SIGNING_KEY.
import { createHash, createPrivateKey, sign } from "node:crypto"
import { execFileSync } from "node:child_process"
import { mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs"
import { join, resolve } from "node:path"

const [command, dir, channel, outDir] = process.argv.slice(2)
const CHANNELS = new Set(["direct", "play"])
const RELEASE_BASE = "https://github.com/elviskienou0-cloud/Kora/releases/download/app-bundle/"

function fail(message) {
  console.error(`app-bundle : ${message}`)
  process.exit(1)
}

if (!dir || !CHANNELS.has(channel)) fail("usage : stamp|pack <dossier> <direct|play> [sortie]")
const version = Number(process.env.VITE_KORA_BUNDLE_VERSION)
if (!Number.isSafeInteger(version) || version <= 0) fail("VITE_KORA_BUNDLE_VERSION manquant ou invalide")

function nativeLevel() {
  const source = readFileSync("android/app/src/main/java/online/koratalent/app/KoraUpdaterPlugin.java", "utf8")
  const match = source.match(/static final int NATIVE_LEVEL = (\d+);/)
  if (!match) fail("NATIVE_LEVEL introuvable dans KoraUpdaterPlugin.java")
  return Number(match[1])
}

if (command === "stamp") {
  writeFileSync(join(dir, "kora-bundle.json"), JSON.stringify({ version, channel }) + "\n")
  console.log(`app-bundle : ${dir} marqué version ${version}, canal ${channel}`)
} else if (command === "pack") {
  if (!outDir) fail("dossier de sortie manquant")
  const pem = process.env.KORA_UPDATE_SIGNING_KEY
  if (!pem) fail("KORA_UPDATE_SIGNING_KEY absent")
  mkdirSync(outDir, { recursive: true })
  const zipName = `bundle-${channel}-${version}.zip`
  const zipPath = resolve(outDir, zipName)
  execFileSync("zip", ["-qr", "-X", zipPath, "."], { cwd: dir })
  const bytes = readFileSync(zipPath)
  const sha256 = createHash("sha256").update(bytes).digest("hex")
  const size = statSync(zipPath).size
  const minNative = nativeLevel()
  const message = `kora-bundle|${channel}|${version}|${minNative}|${sha256}|${size}`
  const sig = sign("sha256", Buffer.from(message, "utf8"), createPrivateKey(pem)).toString("base64")
  const manifest = { version, channel, min_native: minNative, sha256, size, url: RELEASE_BASE + zipName, sig }
  writeFileSync(join(outDir, `manifest-${channel}.json`), JSON.stringify(manifest, null, 2) + "\n")
  console.log(`app-bundle : ${zipName} (${size} octets) signé, natif minimum ${minNative}`)
} else {
  fail(`commande inconnue : ${command}`)
}
