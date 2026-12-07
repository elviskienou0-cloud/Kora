import { Suspense } from "react"

import { Loading, Screen, TopBar } from "../../ui"
import { useTx } from "../../tx"

/** Texte légal du site affiché comme un écran de l'app (sans en-tête, pied de page ni liens du site). */
export default function Doc({ title, children }) {
  const { tx } = useTx()
  return (
    <Screen>
      <TopBar title={tx(title[0], title[1])} />
      <div className="ka-doc">
        <Suspense fallback={<Loading />}>{children}</Suspense>
      </div>
    </Screen>
  )
}
