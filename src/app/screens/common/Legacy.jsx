import { Suspense } from "react"
import { useNavigate } from "react-router-dom"
import { ChevronLeft } from "lucide-react"

import { useTx } from "../../tx"
import { Loading } from "../../ui"

/** Affiche une page du site dans l'app, sous une barre de retour. */
export default function Legacy({ title = [], children }) {
  const navigate = useNavigate()
  const { tx } = useTx()
  const goBack = () => (window.history.length > 1 ? navigate(-1) : navigate("/"))
  return (
    <div className="ka-legacy">
      <div className="ka-legacy-bar">
        <button type="button" className="ka-icon-btn bare" onClick={goBack} aria-label={tx("Retour", "Back")}>
          <ChevronLeft size={24} />
        </button>
        <span className="ka-title ka-ellipsis">{tx(title[0], title[1])}</span>
      </div>
      <div style={{ padding: "0 16px" }}>
        <Suspense fallback={<Loading />}>{children}</Suspense>
      </div>
    </div>
  )
}
