import { renderToString } from "react-dom/server"
import { MemoryRouter } from "react-router-dom"
import LandingView from "./LandingView.jsx"

// Point d'entrée SSR utilisé uniquement par scripts/prerender-landing.mjs.
export function render(plans) {
  return renderToString(
    <MemoryRouter>
      <LandingView en={false} plans={plans} languageControl={<span className="kl-lang" aria-hidden="true">FR → EN</span>} />
    </MemoryRouter>
  )
}
