import { useEffect } from "react"
import { useNavigate } from "react-router-dom"

import { initNativeApp } from "@/lib/nativeApp"

/** Branche les fonctions natives (Android / iOS). Invisible et sans effet sur le web. */
export default function NativeBridge() {
  const navigate = useNavigate()

  useEffect(() => {
    let cleanup = () => {}
    let cancelled = false
    initNativeApp(navigate).then((fn) => {
      if (cancelled) fn?.()
      else cleanup = fn || (() => {})
    })
    return () => {
      cancelled = true
      cleanup()
    }
  }, [navigate])

  return null
}
