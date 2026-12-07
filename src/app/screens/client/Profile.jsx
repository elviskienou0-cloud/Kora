import { FolderOpen, Heart } from "lucide-react"

import { useAuth } from "@/lib/AuthContext"
import { useTx } from "../../tx"
import { Screen } from "../../ui"
import { useBadges, useFavoriteIds } from "../../lib/data"
import { CommonSettings, MenuItem, ProfileHeader } from "../common/ProfileParts"

export default function ClientProfile() {
  const { tx } = useTx()
  const { user } = useAuth()
  const { data: badges } = useBadges(user)
  const { data: favorites = [] } = useFavoriteIds(user?.authId)
  return (
    <Screen tabs>
      <div className="ka-stack">
        <h1 className="ka-h1" style={{ fontSize: 26 }}>{tx("Profil", "Profile")}</h1>
        <ProfileHeader subtitle={`${tx("Client", "Client")} · ${user?.email || ""}`} />
        <div className="ka-list">
          <MenuItem icon={Heart} label={tx("Favoris", "Favourites")} sub={tx(`${favorites.length} talent${favorites.length > 1 ? "s" : ""}`, `${favorites.length} talent${favorites.length > 1 ? "s" : ""}`)} to="/favoris" />
          <MenuItem icon={FolderOpen} label={tx("Mes projets", "My projects")} to="/client/projects" />
        </div>
        <CommonSettings settingsPath="/client/settings" notificationsBadge={badges?.notifications || 0} />
      </div>
    </Screen>
  )
}
