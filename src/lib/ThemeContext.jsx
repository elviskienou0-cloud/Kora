import { createContext, useContext, useEffect, useMemo } from "react"

import { useI18n } from "@/i18n/kora-i18n.jsx"

const ThemeContext = createContext(null)

/**
 * Thème réellement affiché (« auto » résolu). Le choix lui-même est conservé
 * par I18nProvider : une seule source pour le menu, les paramètres et les messages.
 */
export function ThemeProvider({ children }) {
  const { isDark, setTheme } = useI18n()
  const theme = isDark ? "dark" : "light"

  useEffect(() => {
    const themeColor = document.querySelector('meta[name="theme-color"]')
    if (themeColor) themeColor.content = theme === "dark" ? "#0e0c08" : "#fbf8f1"
  }, [theme])

  const value = useMemo(() => ({ theme, setTheme }), [theme, setTheme])

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}

export function useTheme() {
  const context = useContext(ThemeContext)
  if (!context) throw new Error("useTheme must be used inside ThemeProvider")
  return context
}
