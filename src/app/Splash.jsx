import { useEffect, useState } from "react"

const SEEN_KEY = "kora-splash-seen"

function alreadySeen() {
  try { return sessionStorage.getItem(SEEN_KEY) === "1" } catch { return false }
}

/** Écran d'ouverture : le logo KORA s'écrit, puis s'efface sur l'app déjà chargée dessous. Une fois par lancement. */
export default function Splash() {
  const [phase, setPhase] = useState(() => (alreadySeen() ? "done" : "in"))

  useEffect(() => {
    if (phase === "done") return undefined
    try { sessionStorage.setItem(SEEN_KEY, "1") } catch { /* stockage indisponible : l'écran s'affichera au prochain lancement */ }
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
    const outTimer = setTimeout(() => setPhase("out"), reduced ? 300 : 1500)
    const doneTimer = setTimeout(() => setPhase("done"), reduced ? 500 : 1900)
    return () => { clearTimeout(outTimer); clearTimeout(doneTimer) }
  }, [phase])

  if (phase === "done") return null
  return (
    <div className={`ka-splash${phase === "out" ? " out" : ""}`} aria-hidden="true">
      <div className="ka-splash-word">
        {"KORA".split("").map((letter, i) => <span key={letter} style={{ animationDelay: `${0.12 + i * 0.08}s` }}>{letter}</span>)}
      </div>
      <span className="ka-splash-line" />
    </div>
  )
}
