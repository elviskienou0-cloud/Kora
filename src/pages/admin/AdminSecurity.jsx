import { useEffect, useState } from "react"
import { History, KeyRound } from "lucide-react"

import { supabase } from "@/lib/supabase"
import { useAuth } from "@/lib/AuthContext.jsx"
import { EmptyBlock, ListGroup, ListRow, PageHead, SectionHead } from "@/components/kora/mobile.jsx"

function formatDate(value) {
  return value ? new Date(value).toLocaleString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "—"
}

function deviceFromAgent(ua = "") {
  if (/android/i.test(ua)) return "Android"
  if (/iphone|ipad/i.test(ua)) return "iPhone / iPad"
  if (/windows/i.test(ua)) return "Windows"
  if (/mac os/i.test(ua)) return "Mac"
  if (/linux/i.test(ua)) return "Linux"
  return "Appareil inconnu"
}

// Historique des connexions admin (journal alimenté par la base).
export default function AdminSecurity() {
  const { user } = useAuth()
  const isSuperAdmin = String(user?.role || "").toLowerCase() === "superadmin"
  const [events, setEvents] = useState([])

  useEffect(() => {
    let mounted = true
    supabase
      .from("admin_login_events")
      .select("id, user_id, event, user_agent, ip, created_at, profiles ( name )")
      .order("created_at", { ascending: false })
      .limit(30)
      .then(({ data, error }) => {
        if (mounted && !error) setEvents(data || [])
      })
    return () => { mounted = false }
  }, [])

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6">
      <PageHead eyebrow="Administration" title="Connexions admin" subtitle="Les 30 dernières connexions à l'administration." />
      <section>
        <SectionHead title="Connexions récentes" hint={isSuperAdmin ? "Tous les administrateurs" : "Vos connexions"} />
        {events.length === 0 ? (
          <EmptyBlock icon={History} title="Aucune connexion enregistrée pour l'instant" />
        ) : (
          <ListGroup>
            {events.map((event) => (
              <ListRow
                key={event.id}
                leading={<span className="kx-row-icon"><KeyRound className="h-5 w-5" /></span>}
                title={`${isSuperAdmin ? `${event.profiles?.name || "Admin"} · ` : ""}${deviceFromAgent(event.user_agent)}`}
                subtitle={event.ip ? `IP ${event.ip}` : "Connexion"}
                meta={formatDate(event.created_at)}
              />
            ))}
          </ListGroup>
        )}
      </section>
    </div>
  )
}
