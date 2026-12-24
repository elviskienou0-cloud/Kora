import { useEffect, useRef } from "react"
import { useI18n, translations } from "@/i18n/kora-i18n.jsx"
import { PAGE_COPY } from "@/i18n/page-copy.js"

const SKIP_TAGS = new Set(["SCRIPT","STYLE","NOSCRIPT","INPUT","TEXTAREA","SELECT","OPTION","CODE","PRE"])
const ATTRIBUTES = ["placeholder","title","aria-label","aria-description"]

function flattenDictionary(source, prefix = "", result = {}) {
  if (!source || typeof source !== "object") return result
  for (const [key, value] of Object.entries(source)) {
    const path = prefix ? `${prefix}.${key}` : key
    if (typeof value === "string") result[path] = value
    else if (value && typeof value === "object") flattenDictionary(value, path, result)
  }
  return result
}

function buildLanguageMaps() {
  const fr = flattenDictionary(translations.fr)
  const en = flattenDictionary(translations.en)
  const frToEn = new Map(), enToFr = new Map()
  for (const key of Object.keys(fr)) {
    const french = String(fr[key] || "").trim(), english = String(en[key] || "").trim()
    if (!french || !english || french === english) continue
    frToEn.set(french, english); enToFr.set(english, french)
  }
  for (const [french, english] of PAGE_COPY) {
    if (!frToEn.has(french)) frToEn.set(french, english)
    if (!enToFr.has(english)) enToFr.set(english, french)
  }
  // Un mot écrit pareil en français et en anglais (« Contact ») ne se traduit pas.
  enToFr.delete("Contact")
  return { frToEn, enToFr }
}
const LANGUAGE_MAPS = buildLanguageMaps()
// Traduction de secours des libellés d'interface encore écrits en dur.
// Seul un texte qui correspond EXACTEMENT à un libellé du dictionnaire est
// remplacé : le contenu saisi par les utilisateurs (bios, messages, demandes,
// noms) n'est jamais réécrit mot à mot. Les zones marquées data-i18n-ignore
// ou .notranslate sont ignorées.
function translateValue(value, language) {
  if (!value || typeof value !== "string") return value
  const map = language === "en" ? LANGUAGE_MAPS.frToEn : LANGUAGE_MAPS.enToFr
  const trimmed = value.trim()
  if (!trimmed) return value
  const translated = map.get(trimmed)
  if (!translated) return value
  const leading = value.slice(0, value.indexOf(trimmed))
  const trailing = value.slice(value.indexOf(trimmed) + trimmed.length)
  return leading + translated + trailing
}
function shouldSkipNode(node) {
  const parent = node.parentElement
  if (!parent || SKIP_TAGS.has(parent.tagName)) return true
  return Boolean(parent.closest("[data-i18n-ignore], .notranslate, [contenteditable=\"true\"]"))
}
function translateDom(language) {
  if (typeof document === "undefined") return
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  const textNodes = []; let node
  while ((node = walker.nextNode())) if (!shouldSkipNode(node)) textNodes.push(node)
  for (const textNode of textNodes) {
    const original = textNode.nodeValue
    if (!original || !original.trim()) continue
    const translated = translateValue(original, language)
    if (translated !== original) textNode.nodeValue = translated
  }
  const elements = document.body.querySelectorAll("input, textarea, [title], [aria-label], [aria-description]")
  for (const element of elements) {
    if (element.closest("[data-i18n-ignore], .notranslate")) continue
    for (const attribute of ATTRIBUTES) {
      if (!element.hasAttribute(attribute)) continue
      const current = element.getAttribute(attribute)
      const translated = translateValue(current, language)
      if (translated !== current) element.setAttribute(attribute, translated)
    }
  }
}
export default function GlobalI18nBridge() {
  const { language } = useI18n()
  const observerRef = useRef(null)
  const translatingRef = useRef(false)
  const timerRef = useRef(null)
  useEffect(() => {
    const run = () => {
      if (timerRef.current) window.clearTimeout(timerRef.current)
      timerRef.current = window.setTimeout(() => {
        if (translatingRef.current) return
        translatingRef.current = true
        try { translateDom(language) } finally { translatingRef.current = false }
      }, 100)
    }
    run()
    observerRef.current?.disconnect()
    const observer = new MutationObserver(run)
    observer.observe(document.body, { childList:true, subtree:true, characterData:true, attributes:true, attributeFilter:ATTRIBUTES })
    observerRef.current = observer
    return () => {
      observer.disconnect()
      observerRef.current = null
      if (timerRef.current) window.clearTimeout(timerRef.current)
    }
  }, [language])
  return null
}