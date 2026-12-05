import { useEffect, useState } from "react"
import { FileText, Loader2, RefreshCw } from "lucide-react"
import { Link, useNavigate } from "react-router-dom"
import { Chip, ChipRow, EmptyBlock, ListGroup, ListRow, Monogram, PageHead, StatusPill } from "@/components/kora/mobile.jsx"

import { Button } from "@/components/ui/button"

import { useAuth } from "@/lib/AuthContext"
import { supabase } from "@/lib/supabase"
import { queryClient } from "@/lib/queryClient"
import { useRequestsQuery } from "@/hooks/queries/useRequestsQuery"
import { useI18n } from "@/i18n/kora-i18n.jsx"

const PAGE_SIZE = 10

const STATUS = {
  pending: {
    labelKey: "requests.pending",
    className:
      "border-primary/20 bg-primary/10 text-primary",
  },

  open: {
    label: "En attente",
    className:
      "border-primary/20 bg-primary/10 text-primary",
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

export default function ClientRequests() {
  const { user } = useAuth()
  const { t, language } = useI18n()
  const clientId = user?.authId || user?.id

  const [page, setPage] = useState(1)
  const [statusFilter, setStatusFilter] = useState("all")
  const navigate = useNavigate()

  const {
    data,
    isLoading,
    isFetching,
    isError,
  } = useRequestsQuery({
    userId: clientId,
    role: "client",
    page,
    pageSize: PAGE_SIZE,
    enabled: Boolean(clientId),
  })

  const requests = data?.data || []
  const totalPages = data?.totalPages || 1
  const totalCount = data?.count || 0

  const [enrichedRequests, setEnrichedRequests] = useState([])

  useEffect(() => {
    let active = true

    async function enrich() {
      if (!requests.length) {
        setEnrichedRequests([])
        return
      }

      const projectIds = [
        ...new Set(
          requests
            .map((row) => row.project_id)
            .filter(Boolean)
        ),
      ]

      const talentIds = [
        ...new Set(
          requests
            .map((row) => row.talent_id)
            .filter(Boolean)
        ),
      ]

      const [
        projectsResult,
        talentsResult,
      ] = await Promise.all([
        projectIds.length
          ? supabase
              .from("projects")
              .select("id,title,due_date")
              .in("id", projectIds)
          : Promise.resolve({ data: [] }),

        talentIds.length
          ? supabase
              .from("talent_profiles")
              .select(
                "id,first_name,last_name,title"
              )
              .in("id", talentIds)
          : Promise.resolve({ data: [] }),
      ])

      if (!active) return

      const projectMap = Object.fromEntries(
        (projectsResult.data || []).map((project) => [
          project.id,
          project,
        ])
      )

      const talentMap = Object.fromEntries(
        (talentsResult.data || []).map((talent) => [
          talent.id,
          talent,
        ])
      )

      setEnrichedRequests(
        requests.map((request) => ({
          ...request,
          project:
            projectMap[request.project_id] || null,
          talent:
            talentMap[request.talent_id] || null,
        }))
      )
    }

    enrich()

    return () => {
      active = false
    }
  }, [requests])

  useEffect(() => {
    if (!clientId) return

    const channel = supabase
      .channel(`client-requests-${clientId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "requests",
          filter: `client_id=eq.${clientId}`,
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
  }, [clientId])

  const refresh = async () => {
    await queryClient.invalidateQueries({
      queryKey: ["requests"],
    })
  }

  const filteredRequests = statusFilter === "all"
    ? enrichedRequests
    : enrichedRequests.filter((request) => String(request.status || "").toLowerCase() === statusFilter)
  const filterOptions = ["all", "pending", "accepted", "completed", "rejected"].filter(
    (key) => key === "all" || STATUS[key]
  )

  return (
    <div className="mx-auto w-full max-w-3xl space-y-4">
      <PageHead
        eyebrow={t("notifications.clientArea")}
        title={t("requests.title")}
        subtitle={totalCount === 1 ? t("requests.countOne", undefined, { count: totalCount }) : t("requests.countMany", undefined, { count: totalCount })}
        actions={
          <button type="button" className="kx-iconbtn" onClick={refresh} disabled={isFetching} aria-label={t("common.refresh")}>
            <RefreshCw className={`h-4 w-4 ${isFetching ? "animate-spin" : ""}`} />
          </button>
        }
      />

      <ChipRow label={t("requests.title")}>
        {filterOptions.map((key) => (
          <Chip key={key} active={statusFilter === key} onClick={() => setStatusFilter(key)}>
            {key === "all" ? (language === "en" ? "All" : "Toutes") : t(STATUS[key].labelKey)}
          </Chip>
        ))}
      </ChipRow>

      {isError ? (
        <div className="rounded-2xl border border-red-500/30 bg-red-500/5 p-4 text-sm text-red-600 dark:text-red-300">{t("errors.loading")}</div>
      ) : null}

      {isLoading ? (
        <div className="flex min-h-[40vh] items-center justify-center">
          <Loader2 className="h-7 w-7 animate-spin text-gold" />
        </div>
      ) : isError ? null : filteredRequests.length === 0 ? (
        <EmptyBlock
          icon={FileText}
          title={t("requests.noRequests")}
          action={<Button asChild className="rounded-full"><Link to="/client/browse">{language === "en" ? "Find a talent" : "Trouver un talent"}</Link></Button>}
        />
      ) : (
        <>
          <ListGroup>
            {filteredRequests.map((request) => {
              const statusKey = String(request.status || "").toLowerCase()
              const status = STATUS[statusKey]
              const talentName = [request.talent?.first_name, request.talent?.last_name].filter(Boolean).join(" ") || t("talents.talent")
              const date = request.created_at
                ? new Date(request.created_at).toLocaleDateString(language === "en" ? "en-GB" : "fr-FR", { day: "numeric", month: "short" })
                : "—"
              return (
                <ListRow
                  key={request.id}
                  leading={<Monogram name={talentName} size={44} />}
                  title={request.title || t("requests.invitation")}
                  subtitle={`${talentName}${request.project?.title ? ` · ${request.project.title}` : ""}`}
                  meta={date}
                  trailing={<StatusPill status={statusKey}>{status?.labelKey ? t(status.labelKey) : status?.label || t("common.unknown")}</StatusPill>}
                  onClick={() => navigate(`/talent/${request.talent_id}`)}
                />
              )
            })}
          </ListGroup>

          {totalPages > 1 ? (
            <div className="flex items-center justify-between pt-2">
              <span className="text-xs text-muted-foreground">{t("requests.pageOf", undefined, { page, total: totalPages })}</span>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" className="rounded-full" disabled={page <= 1 || isFetching} onClick={() => setPage((value) => Math.max(1, value - 1))}>{t("common.previous")}</Button>
                <Button variant="outline" size="sm" className="rounded-full" disabled={page >= totalPages || isFetching} onClick={() => setPage((value) => Math.min(totalPages, value + 1))}>{t("common.next")}</Button>
              </div>
            </div>
          ) : null}
        </>
      )}
    </div>
  )
}