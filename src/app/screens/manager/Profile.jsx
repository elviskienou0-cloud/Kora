import { BarChart3, Briefcase, Building2, CreditCard, Users } from "lucide-react"

import { useAuth } from "@/lib/AuthContext"
import { useTx } from "../../tx"
import { Screen } from "../../ui"
import { useBadges, useMySubscription, useMyTalents } from "../../lib/data"
import { useRequestsQuery } from "@/hooks/queries/useRequestsQuery"
import { CommonSettings, MenuItem, ProfileHeader } from "../common/ProfileParts"
import { SubscriptionCard } from "./Dashboard"

export default function ManagerProfile() {
  const { tx } = useTx()
  const { user } = useAuth()
  const { data: badges } = useBadges(user)
  const subscription = useMySubscription()
  const talents = useMyTalents(user?.authId)
  const requests = useRequestsQuery({ userId: user?.authId, role: "manager", pageSize: 100 })
  const mine = talents.data || []
  const rated = mine.filter((t) => Number(t.rating) > 0)
  const avg = rated.length ? rated.reduce((s, t) => s + Number(t.rating), 0) / rated.length : 0
  return (
    <Screen tabs>
      <div className="ka-stack ka-stagger">
        <h1 className="ka-h1" style={{ fontSize: 26 }}>{tx("Profil", "Profile")}</h1>
        <ProfileHeader subtitle={`${tx("Manager", "Manager")} · ${user?.email || ""}`} stats={[[tx("Talents", "Talents"), mine.length], [tx("Demandes", "Requests"), (requests.data?.data || []).length], [tx("Note moy.", "Avg rating"), avg, (n) => (n ? n.toFixed(1).replace(".", ",") : "—")]]} />
        {!subscription.isLoading && <SubscriptionCard subscription={subscription.data} talentCount={(talents.data || []).length} compact />}
        <div className="ka-list">
          <MenuItem icon={BarChart3} label={tx("Statistiques", "Statistics")} sub={tx("Vues, demandes, taux d'acceptation", "Views, requests, acceptance rate")} to="/manager/analytics" />
          <MenuItem icon={CreditCard} label={tx("Abonnement et paiements", "Subscription and payments")} to="/manager/subscription" />
          <MenuItem icon={Briefcase} label={tx("Projets", "Projects")} to="/manager/projects" />
          <MenuItem icon={Users} label={tx("Équipe", "Team")} to="/manager/team" />
          <MenuItem icon={Building2} label={tx("Profil de l'agence", "Agency profile")} sub={tx("Nom, bio, ville, couverture", "Name, bio, city, cover")} to="/compte" />
        </div>
        <CommonSettings notificationsBadge={badges?.notifications || 0} />
      </div>
    </Screen>
  )
}
