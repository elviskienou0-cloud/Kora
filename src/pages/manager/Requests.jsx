import {
  useEffect,
  useState,
} from "react"
import {
  ChevronLeft,
  ChevronRight,
  FileText,
  Loader2,
  RefreshCw,
} from "lucide-react"
import { useNavigate } from "react-router-dom"
import { Chip, ChipRow, EmptyBlock, ListGroup, ListRow, Monogram, PageHead, StatusPill } from "@/components/kora/mobile.jsx"

import { Button } from "@/components/ui/button"

import { useAuth } from "@/lib/AuthContext"
import { useI18n } from "@/i18n/kora-i18n.jsx"
import { supabase } from "@/lib/supabase"
import { queryClient } from "@/lib/queryClient"

import { useRequestsQuery } from "@/hooks/queries/useRequestsQuery"

const PAGE_SIZE = 10

const STATUS = {
  pending: {
    labelKey: "requests.pending",
    className:
      "border-amber-500/30 bg-amber-500/10 text-amber-700",
  },
  open: {
    label: "En attente",
    className:
      "border-amber-500/30 bg-amber-500/10 text-amber-700",
  },
  accepted: {
    labelKey: "requests.accepted",
    className:
      "border-emerald-500/30 bg-emerald-500/10 text-emerald-700",
  },
  rejected: {
    labelKey: "requests.rejected",
    className:
      "border-red-500/30 bg-red-500/10 text-red-700",
  },
}

export default function ManagerRequests() {
  const { t, language } = useI18n()
  const locale = language === "en" ? "en-GB" : "fr-FR"
  const navigate = useNavigate()
  const { user } = useAuth()
  const managerId = user?.authId || user?.id

  const [page, setPage] = useState(1)
  const [statusFilter, setStatusFilter] = useState("all")
  const [enrichedRequests, setEnrichedRequests] = useState([])

  const {
    data,
    isLoading,
    isFetching,
    error,
  } = useRequestsQuery({
    userId: managerId,
    role: "manager",
    page,
    pageSize: PAGE_SIZE,
    status: statusFilter === "all" ? null : statusFilter,
    enabled: Boolean(managerId),
  })

  const requests = data?.data || []
  const totalCount = Number(data?.count) || 0
  const totalPages = data?.totalPages || 1

  useEffect(() => {
    if (page > totalPages) setPage(totalPages)
  }, [page, totalPages])

  useEffect(() => {
    let active = true

    async function enrichRequests() {
      if (!requests.length) {
        setEnrichedRequests([])
        return
      }

      const projectIds = [
        ...new Set(
          requests.map((r) => r.project_id).filter(Boolean)
        ),
      ]

      const talentIds = [
        ...new Set(
          requests.map((r) => r.talent_id).filter(Boolean)
        ),
      ]

      const clientIds = [
        ...new Set(
          requests.map((r) => r.client_id).filter(Boolean)
        ),
      ]

      const [
        projectsResult,
        talentsResult,
        clientsResult,
      ] = await Promise.all([
        projectIds.length
          ? supabase
              .from("projects")
              .select("id,title,due_date,status")
              .in("id", projectIds)
          : Promise.resolve({ data: [], error: null }),

        talentIds.length
          ? supabase
              .from("talent_profiles")
              .select("id,first_name,last_name,title")
              .in("id", talentIds)
          : Promise.resolve({ data: [], error: null }),

        clientIds.length
          ? supabase
              .from("profiles")
              .select("id,name,role,avatar")
              .in("id", clientIds)
          : Promise.resolve({ data: [], error: null }),
      ])

      if (!active) return

      const projectMap = Object.fromEntries(
        (projectsResult.data || []).map((item) => [
          item.id,
          item,
        ])
      )

      const talentMap = Object.fromEntries(
        (talentsResult.data || []).map((item) => [
          item.id,
          item,
        ])
      )

      const clientMap = Object.fromEntries(
        (clientsResult.data || []).map((item) => [
          item.id,
          item,
        ])
      )

      setEnrichedRequests(
        requests.map((request) => ({
          ...request,
          project:
            projectMap[request.project_id] || null,
          talent:
            talentMap[request.talent_id] || null,
          client:
            clientMap[request.client_id] || null,
        }))
      )
    }

    enrichRequests()

    return () => {
      active = false
    }
  }, [requests])

  useEffect(() => {
    if (!managerId) return

    const channel = supabase
      .channel(`manager-requests-${managerId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "requests",
          filter: `manager_id=eq.${managerId}`,
        },
        () => {
          queryClient.invalidateQueries({
            queryKey: ["requests"],
          })
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [managerId])

  const refresh = async () => {
    await queryClient.invalidateQueries({
      queryKey: ["requests"],
    })
  }

  const changeStatusFilter = (value) => {
    setStatusFilter(value)
    setPage(1)
  }

  return (
    <div className="mx-auto w-full max-w-3xl space-y-4">
      <PageHead
        eyebrow="Espace Manager"
        title="Demandes reçues"
        subtitle={`${totalCount} ${language === "en" ? "request" : "demande"}${totalCount > 1 ? "s" : ""}`}
        actions={
          <button type="button" className="kx-iconbtn" onClick={refresh} disabled={isFetching} aria-label="Actualiser">
            <RefreshCw className={`h-4 w-4 ${isFetching ? "animate-spin" : ""}`} />
          </button>
        }
      />

      <ChipRow label="Filtrer les demandes">
        {[
          ["all", "Toutes"],
          ["pending", "En attente"],
          ["accepted", "Acceptées"],
          ["rejected", "Refusées"],
        ].map(([value, label]) => (
          <Chip key={value} active={statusFilter === value} onClick={() => changeStatusFilter(value)}>{label}</Chip>
        ))}
      </ChipRow>

      {error ? (
        <div className="rounded-2xl border border-red-500/30 bg-red-500/5 p-4 text-sm text-red-600 dark:text-red-300">
          {error.message || "Impossible de charger les demandes."}
        </div>
      ) : null}

      {isLoading ? (
        <div className="flex min-h-[40vh] items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-gold" />
        </div>
      ) : enrichedRequests.length === 0 ? (
        <EmptyBlock icon={FileText} title={t("requests.noRequests")} text="Les nouvelles invitations envoyées par les clients apparaîtront ici." />
      ) : (
        <>
          <ListGroup>
            {enrichedRequests.map((request) => {
              const statusKey = String(request.status || "").toLowerCase()
              const status = STATUS[statusKey]
              const talentName = [request.talent?.first_name, request.talent?.last_name].filter(Boolean).join(" ") || "Talent"
              const clientName = request.client?.name || "Client"
              const budget = request.budget != null ? `${Number(request.budget).toLocaleString(locale)} ${request.currency || "XOF"}` : null
              return (
                <ListRow
                  key={request.id}
                  leading={<Monogram name={clientName} size={44} />}
                  title={request.title || "Invitation"}
                  subtitle={`${clientName} → ${talentName}`}
                  meta={[request.created_at ? new Date(request.created_at).toLocaleDateString(locale, { day: "numeric", month: "short" }) : null, budget].filter(Boolean).join(" · ")}
                  trailing={<StatusPill status={statusKey}>{status?.labelKey ? t(status.labelKey) : status?.label || request.status || "—"}</StatusPill>}
                  onClick={() => navigate(`/manager/requests/${request.id}`)}
                />
              )
            })}
          </ListGroup>

          {totalPages > 1 ? (
            <div className="flex items-center justify-between pt-2">
              <p className="text-xs text-muted-foreground">Page <strong className="text-foreground">{page}</strong> sur <strong className="text-foreground">{totalPages}</strong></p>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" className="rounded-full" disabled={page <= 1 || isFetching} onClick={() => setPage((current) => Math.max(1, current - 1))}><ChevronLeft className="h-4 w-4" /></Button>
                <Button variant="outline" size="sm" className="rounded-full" disabled={page >= totalPages || isFetching} onClick={() => setPage((current) => Math.min(totalPages, current + 1))}><ChevronRight className="h-4 w-4" /></Button>
              </div>
            </div>
          ) : null}
        </>
      )}
    </div>
  )

}
