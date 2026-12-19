import { Link } from "react-router-dom"
import { PLAY_STORE_BUILD } from "@/lib/platform"
import { useQuery } from "@tanstack/react-query"
import { LockKeyhole } from "lucide-react"

import { supabase } from "@/lib/supabase"
import { useTx } from "./tx"
import { Empty, Loading, Screen, TopBar } from "./ui"

const FIELDS = { requests: "can_manage_requests", notifications: "can_view_notifications", projects: "can_manage_projects", analytics: "can_view_advanced_analytics", team: "can_manage_team" }
const PLAN = { requests: "Gratuit", notifications: "Gratuit", projects: "Business", analytics: "Business", team: "Business" }

/** Vérifie que la formule du manager donne accès à l'écran ; sinon propose les formules. */
export default function FeatureGate({ feature, children }) {
  const { tx } = useTx()
  const query = useQuery({
    queryKey: ["app", "plan-access"],
    staleTime: 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_my_manager_plan_access")
      if (error) throw error
      return data || {}
    },
  })
  if (query.isLoading) return <Loading />
  if (query.data?.[FIELDS[feature]] === true) return children
  return (
    <Screen>
      <TopBar />
      <Empty icon={LockKeyhole}
        title={query.isError ? tx("Vérification impossible", "Could not check your plan") : PLAY_STORE_BUILD ? tx("Non inclus dans ta formule", "Not included in your plan") : tx(`Disponible avec la formule ${PLAN[feature]}`, `Available on the ${PLAN[feature]} plan`)}
        text={query.isError ? tx("Vérifie ta connexion et réessaie.", "Check your connection and try again.") : tx("Cet écran n'est pas inclus dans ta formule.", "This screen isn't included in your plan.")}
        action={query.isError
          ? <button type="button" className="ka-btn sm" onClick={() => query.refetch()}>{tx("Réessayer", "Retry")}</button>
          : PLAY_STORE_BUILD ? null : <Link to="/manager/subscription" className="ka-btn sm">{tx("Voir les formules", "See plans")}</Link>} />
    </Screen>
  )
}
