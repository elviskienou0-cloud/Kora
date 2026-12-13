import { useEffect, useLayoutEffect } from "react"
import { useLocation, useNavigationType } from "react-router-dom"

// Mémorise la position de défilement par entrée d'historique pour la restaurer
// au retour arrière/avant (POP). Une nouvelle navigation (PUSH/REPLACE) repart
// en haut ; une ancre (#id) défile vers l'élément visé.
const scrollPositions = new Map()

export default function ScrollToTop() {
  const { pathname, hash, key } = useLocation()
  const navigationType = useNavigationType()

  useEffect(() => {
    const remember = () => scrollPositions.set(key, window.scrollY)
    window.addEventListener("scroll", remember, { passive: true })
    return () => {
      remember()
      window.removeEventListener("scroll", remember)
    }
  }, [key])

  useLayoutEffect(() => {
    if (navigationType === "POP") {
      const saved = scrollPositions.get(key)
      if (typeof saved === "number") {
        window.scrollTo({ top: saved, left: 0, behavior: "auto" })
        return
      }
    }
    if (hash) {
      const target = document.querySelector(hash)
      if (target) {
        target.scrollIntoView({ behavior: "smooth", block: "start" })
        return
      }
    }
    window.scrollTo({ top: 0, left: 0, behavior: "auto" })
  }, [pathname, hash, key, navigationType])

  return null
}
