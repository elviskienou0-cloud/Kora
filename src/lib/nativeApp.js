import { isNativeApp, nativePlatform, PUBLIC_SITE_URL } from "@/lib/platform"

/**
 * Initialisation propre aux applications Android / iOS :
 * barre d'état, écran de démarrage, bouton retour Android, liens profonds.
 * Ne fait rien sur le site web.
 */
export async function initNativeApp(navigate) {
  if (!isNativeApp()) return () => {}

  document.documentElement.classList.add("kora-native", `kora-native-${nativePlatform()}`)

  const [{ App }, { StatusBar, Style }, { SplashScreen }] = await Promise.all([
    import("@capacitor/app"),
    import("@capacitor/status-bar"),
    import("@capacitor/splash-screen"),
  ])

  const applyStatusBar = async () => {
    try {
      const dark = document.documentElement.classList.contains("dark")
      await StatusBar.setStyle({ style: dark ? Style.Dark : Style.Light })
      if (nativePlatform() === "android") {
        await StatusBar.setBackgroundColor({ color: dark ? "#000000" : "#ffffff" })
      }
    } catch {
      // plugin indisponible
    }
  }

  await applyStatusBar()
  const themeObserver = new MutationObserver(applyStatusBar)
  themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] })

  try {
    await SplashScreen.hide()
  } catch {
    // rien
  }

  // Bouton retour Android : page précédente, sinon on quitte l'app.
  const backHandle = await App.addListener("backButton", ({ canGoBack }) => {
    if (canGoBack && window.history.length > 1) window.history.back()
    else App.exitApp()
  }).catch(() => null)

  // Liens profonds : https://koratalent.online/talent/xxx ouvre directement l'écran dans l'app.
  const urlHandle = await App.addListener("appUrlOpen", ({ url }) => {
    try {
      const parsed = new URL(url)
      const site = new URL(PUBLIC_SITE_URL)
      if (parsed.hostname === site.hostname || parsed.protocol === "kora:") {
        const path = parsed.protocol === "kora:" ? `/${parsed.host}${parsed.pathname}` : parsed.pathname
        navigate(`${path}${parsed.search}${parsed.hash}`)
      }
    } catch {
      // lien invalide
    }
  }).catch(() => null)

  return () => {
    themeObserver.disconnect()
    backHandle?.remove()
    urlHandle?.remove()
  }
}
