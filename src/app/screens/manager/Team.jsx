import { useState } from "react"
import { Link } from "react-router-dom"
import { useQuery } from "@tanstack/react-query"
import { toast } from "sonner"
import { BarChart3, ShieldCheck, Users, X } from "lucide-react"

import { supabase } from "@/lib/supabase"
import { useTx } from "../../tx"
import { Empty, ErrorBlock, Field, Loading, Screen, Switch, TopBar } from "../../ui"
import { PLAY_STORE_BUILD } from "@/lib/platform"

const EMPTY = { can_manage_team: false, members: [], outgoing_invitations: [], incoming_invitations: [], workspaces: [] }

export default function Team() {
  const { tx } = useTx()
  const [email, setEmail] = useState("")
  const [perms, setPerms] = useState({ "analytics.read": true, "reports.export": false })
  const [busy, setBusy] = useState("")
  const query = useQuery({
    queryKey: ["app", "team"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_my_manager_team_context")
      if (error) throw error
      return { ...EMPTY, ...(data || {}) }
    },
  })

  if (query.isLoading) return <Loading />
  if (query.isError) return <Screen><TopBar title={tx("Équipe", "Team")} /><ErrorBlock error={query.error} onRetry={() => query.refetch()} /></Screen>
  const c = query.data

  const call = async (key, rpc, args, ok) => {
    setBusy(key)
    try {
      const { error } = await supabase.rpc(rpc, args)
      if (error) throw error
      toast.success(ok)
      await query.refetch()
    } catch (err) {
      toast.error(err?.message || tx("Action impossible", "Could not update"))
    } finally {
      setBusy("")
    }
  }

  const invite = async () => {
    if (!email.trim()) return
    await call("invite", "manager_invite_team_member", { p_email: email.trim(), p_permissions: perms }, tx("Invitation envoyée dans KORA", "Invitation sent in KORA"))
    setEmail("")
  }

  return (
    <Screen>
      <TopBar title={tx("Équipe", "Team")} />
      <div className="ka-stack">
        {c.incoming_invitations.length > 0 && (
          <>
            <h2 className="ka-h2">{tx("Invitations reçues", "Invitations for you")}</h2>
            {c.incoming_invitations.map((inv) => (
              <div key={inv.id} className="ka-card gold ka-stack" style={{ gap: 10 }}>
                <span>{tx(`${inv.manager_name || "Un manager"} t'invite dans son équipe.`, `${inv.manager_name || "A manager"} invites you to their team.`)}</span>
                <div className="ka-actions">
                  <button type="button" className="ka-btn sm ghost" disabled={busy === inv.id} onClick={() => call(inv.id, "manager_decline_team_invitation", { p_invitation_id: inv.id }, tx("Invitation refusée", "Invitation declined"))}>{tx("Refuser", "Decline")}</button>
                  <button type="button" className="ka-btn sm" disabled={busy === inv.id} onClick={() => call(inv.id, "manager_accept_team_invitation", { p_invitation_id: inv.id }, tx("Invitation acceptée", "Invitation accepted"))}>{tx("Accepter", "Accept")}</button>
                </div>
              </div>
            ))}
          </>
        )}

        {!c.can_manage_team ? (
          <Empty icon={Users} title={tx("Travailler en équipe", "Work as a team")} text={PLAY_STORE_BUILD ? tx("Non inclus dans ta formule actuelle.", "Not included in your current plan.") : tx("La formule Business permet d'inviter des collaborateurs.", "The Business plan lets you invite collaborators.")} action={PLAY_STORE_BUILD ? null : <Link to="/manager/subscription" className="ka-btn sm">{tx("Voir les formules", "See plans")}</Link>} />
        ) : (
          <>
            <div className="ka-card ka-stack" style={{ gap: 12 }}>
              <span className="ka-overline">{tx("Inviter un collaborateur", "Invite a collaborator")}</span>
              <Field id="em" label={tx("E-mail d'un compte KORA existant", "Email of an existing KORA account")} hint={tx("L'invitation apparaît dans son espace KORA. Aucun e-mail n'est envoyé.", "The invitation shows in their KORA space. No email is sent.")}>
                <input id="em" className="ka-input" type="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} />
              </Field>
              <div className="ka-between"><span>{tx("Voir les statistiques", "View statistics")}</span><Switch checked={perms["analytics.read"]} onChange={(v) => setPerms({ "analytics.read": v, "reports.export": v && perms["reports.export"] })} label={tx("Voir les statistiques", "View statistics")} /></div>
              <div className="ka-between"><span>{tx("Exporter les rapports", "Export reports")}</span><Switch checked={perms["reports.export"]} onChange={(v) => setPerms((p) => ({ ...p, "reports.export": v && p["analytics.read"] }))} label={tx("Exporter les rapports", "Export reports")} /></div>
              <button type="button" className="ka-btn block" onClick={invite} disabled={!email.trim() || busy === "invite"}>{tx("Envoyer l'invitation", "Send invitation")}</button>
            </div>

            <h2 className="ka-h2">{tx("Ton équipe", "Your team")}</h2>
            {c.members.length === 0 ? <p className="ka-sub">{tx("Aucun membre pour l'instant.", "No members yet.")}</p> : c.members.map((m) => (
              <div key={m.id} className="ka-card ka-stack" style={{ gap: 10 }}>
                <div className="ka-between">
                  <span className="ka-row" style={{ gap: 8, fontWeight: 600 }}><ShieldCheck size={16} className="ka-ic-gold" />{m.name || tx("Manager KORA", "KORA manager")}</span>
                  <button type="button" className="ka-icon-btn bare" aria-label={tx("Retirer l'accès", "Remove access")} disabled={busy === m.id} onClick={() => call(m.id, "manager_remove_team_member", { p_member_id: m.id }, tx("Accès retiré", "Access removed"))}><X size={18} /></button>
                </div>
                <div className="ka-between"><span className="ka-sub">{tx("Statistiques", "Statistics")}</span><Switch checked={Boolean(m.permissions?.["analytics.read"])} onChange={(v) => call(m.id, "manager_update_team_member_permissions", { p_member_id: m.id, p_permissions: { ...m.permissions, "analytics.read": v, "reports.export": v ? Boolean(m.permissions?.["reports.export"]) : false } }, tx("Droits mis à jour", "Permissions updated"))} label={tx("Statistiques", "Statistics")} /></div>
                <div className="ka-between"><span className="ka-sub">{tx("Exports", "Exports")}</span><Switch checked={Boolean(m.permissions?.["reports.export"])} onChange={(v) => m.permissions?.["analytics.read"] && call(m.id, "manager_update_team_member_permissions", { p_member_id: m.id, p_permissions: { ...m.permissions, "reports.export": v } }, tx("Droits mis à jour", "Permissions updated"))} label={tx("Exports", "Exports")} /></div>
              </div>
            ))}

            {c.outgoing_invitations.length > 0 && (
              <>
                <h2 className="ka-h2">{tx("Invitations en attente", "Pending invitations")}</h2>
                <div className="ka-list">
                  {c.outgoing_invitations.map((inv) => (
                    <div key={inv.id} className="ka-between" style={{ padding: "12px 14px" }}>
                      <span className="ka-ellipsis">{inv.email}</span>
                      <button type="button" className="ka-link" disabled={busy === inv.id} onClick={() => call(inv.id, "manager_revoke_team_invitation", { p_invitation_id: inv.id }, tx("Invitation annulée", "Invitation revoked"))}>{tx("Annuler", "Revoke")}</button>
                    </div>
                  ))}
                </div>
              </>
            )}
          </>
        )}

        {c.workspaces.length > 0 && (
          <>
            <h2 className="ka-h2">{tx("Espaces partagés avec toi", "Workspaces shared with you")}</h2>
            <div className="ka-list">
              {c.workspaces.map((w) => (
                <Link key={w.manager_id} to={`/manager/analytics?workspace=${w.manager_id}`}><BarChart3 size={20} className="ka-ic-gold" /><span className="ka-grow">{w.manager_name || "Manager"}</span></Link>
              ))}
            </div>
          </>
        )}
      </div>
    </Screen>
  )
}
