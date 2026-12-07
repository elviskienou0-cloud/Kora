import { BarChart3, Briefcase, Building2, CreditCard, Users } from "lucide-react"

import { useAuth } from "@/lib/AuthContext"
import { useTx } from "../../tx"
import { Screen } from "../../ui"
import { useBadges, useMySubscription, useMyTalents } from "../../lib/data"
import { CommonSettings, MenuItem, ProfileHeader } from "../common/ProfileParts"
import { SubscriptionCard } from "./Dashboard"

export default function ManagerProfile() {
  const { tx } = useTx()
  const { user } = useAuth()
  const { data: badges } = useBadges(user)
  const subscription = useMySubscription()
  const talents = useMyTalents(user?.authId)
  return (
    <Screen tabs>
      <div className="ka-stack">
        <h1 className="ka-h1" style={{ fontSize: 26 }}>{tx("Profil", "Profile")}</h1>
        <ProfileHeader subtitle={`${tx("Manager", "Manager")} · ${user?.email || ""}`} />
        {!subscription.isLoading && <SubscriptionCard subscription={subscription.data} talentCount={(talents.data || []).length} compact />}
        <div className="ka-list">
          <MenuItem icon={BarChart3} label={tx("Statistiques", "Statistics")} sub={tx("Vues, demandes, taux d'acceptation", "Views, requests, acceptance rate")} to="/manager/analytics" />
          <MenuItem icon={CreditCard} label={tx("Suivi des paiements", "Payments")} to="/manager/payment-tracking" />
          <MenuItem icon={Briefcase} label={tx("Projets", "Projects")} to="/manager/projects" />
          <MenuItem icon={Users} label={tx("Équipe", "Team")} to="/manager/team" />
          <MenuItem icon={Building2} label={tx("Profil de l'agence", "Agency profile")} sub={tx("Nom, bio, ville, couverture", "Name, bio, city, cover")} to="/manager/settings" />
        </div>
        <CommonSettings settingsPath="/manager/settings" notificationsBadge={badges?.notifications || 0} />
      </div>
    </Screen>
  )
}
