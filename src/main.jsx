import React from "react"
import ReactDOM from "react-dom/client"
import { BrowserRouter } from "react-router-dom"
import { QueryClientProvider } from "@tanstack/react-query"
import { I18nProvider } from "@/i18n/kora-i18n.jsx"
import App from "./App.jsx"
import { AuthProvider } from "@/lib/AuthContext.jsx"
import { ThemeProvider } from "@/lib/ThemeContext.jsx"
import FormDraftPersistence from "@/components/FormDraftPersistence.jsx"
import GlobalI18nBridge from "@/components/GlobalI18nBridge.jsx"
import { queryClient } from "@/lib/queryClient.js"
import { showConsoleSecurityWarning } from "@/lib/consoleSecurityWarning.js"
import "./index.css"
import "./styles/workspace-theme.css"
import "./styles/nuit-doree.css"
import "./styles/kora-mobile.css"
import "./styles/kora-landing.css"
import { removeLandingPrerender } from "@/lib/landingPrerender.js"
import { isAppMode } from "@/app/appMode"

showConsoleSecurityWarning()

// La copie statique de la landing ne sert que sur « / » dans le navigateur.
if (window.location.pathname !== "/" || isAppMode()) removeLandingPrerender()

ReactDOM.createRoot(
  document.getElementById("root")
).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <I18nProvider>
        <ThemeProvider>
          <AuthProvider>
            <BrowserRouter>
              <FormDraftPersistence />
              <GlobalI18nBridge />
              <App />
            </BrowserRouter>
          </AuthProvider>
        </ThemeProvider>
      </I18nProvider>
    </QueryClientProvider>
  </React.StrictMode>
)
