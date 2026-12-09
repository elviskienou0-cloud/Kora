import { useEffect, useMemo, useRef, useState } from "react"
import { useSearchParams } from "react-router-dom"
import { Search, SlidersHorizontal, Users, X } from "lucide-react"

import { useTalentsQuery } from "@/hooks/queries/useTalentsQuery"
import { useTx } from "../../tx"
import { Empty, ErrorBlock, Field, Screen, Sheet, Skeletons, Switch } from "../../ui"
import { useCategories } from "../../lib/data"
import { TalentTile } from "../../components"

export default function Explore() {
  const { tx } = useTx()
  const [params, setParams] = useSearchParams()
  const inputRef = useRef(null)
  const [search, setSearch] = useState(params.get("q") || "")
  const [debounced, setDebounced] = useState(search)
  const [sheet, setSheet] = useState(false)
  const [page, setPage] = useState(1)
  const categoryId = params.get("cat") || null
  const onlyAvailable = params.get("dispo") === "1"
  const onlyVerified = params.get("verif") === "1"
  const maxRate = params.get("max") || ""
  const { data: categories = [] } = useCategories()

  useEffect(() => { if (params.get("focus") === "1") inputRef.current?.focus() }, [params])
  useEffect(() => { const t = setTimeout(() => setDebounced(search), 300); return () => clearTimeout(t) }, [search])
  useEffect(() => { setPage(1) }, [debounced, categoryId, onlyAvailable, onlyVerified, maxRate])

  const query = useTalentsQuery({
    page,
    pageSize: 20,
    search: debounced,
    categoryId,
    available: onlyAvailable ? true : "all",
    verified: onlyVerified ? true : "all",
    maxRate: maxRate || null,
  })
  const [items, setItems] = useState([])
  useEffect(() => {
    const rows = query.data?.data
    if (!rows) return
    setItems((prev) => (page === 1 ? rows : [...prev, ...rows.filter((r) => !prev.some((p) => p.id === r.id))]))
  }, [query.data, page])

  const total = Math.max(Number(query.data?.count || 0), items.length)
  const hasMore = items.length < total
  const setParam = (key, value) => {
    const next = new URLSearchParams(params)
    if (value === null || value === "" || value === false) next.delete(key)
    else next.set(key, value)
    next.delete("focus")
    setParams(next, { replace: true })
  }
  const filterCount = [onlyAvailable, onlyVerified, Boolean(maxRate)].filter(Boolean).length
  const activeCategory = useMemo(() => categories.find((c) => String(c.id) === String(categoryId)), [categories, categoryId])

  return (
    <Screen tabs>
      <div className="ka-stack">
        <h1 className="ka-h1" style={{ fontSize: 26 }}>{tx("Explorer", "Explore")}</h1>
        <div className="ka-row" style={{ gap: 8 }}>
          <label className="ka-search ka-grow">
            <Search size={18} />
            <input ref={inputRef} value={search} onChange={(e) => setSearch(e.target.value)} placeholder={tx("Nom, catégorie, compétence…", "Name, category, skill…")} aria-label={tx("Rechercher un talent", "Search talent")} enterKeyHint="search" />
            {search && <button type="button" className="ka-icon-btn bare" style={{ width: 32, height: 32 }} onClick={() => setSearch("")} aria-label={tx("Effacer", "Clear")}><X size={16} /></button>}
          </label>
          <button type="button" className="ka-icon-btn" style={{ width: 48, height: 48 }} onClick={() => setSheet(true)} aria-label={tx("Filtres", "Filters")}>
            <SlidersHorizontal size={20} />
            {filterCount > 0 && <span className="ka-dot" />}
          </button>
        </div>
        <div className="ka-scroll-x">
          <button type="button" className={`ka-chip${!categoryId ? " on" : ""}`} onClick={() => setParam("cat", null)}>{tx("Tous", "All")}</button>
          {categories.map((c) => (
            <button key={c.id} type="button" className={`ka-chip${String(c.id) === String(categoryId) ? " on" : ""}`} onClick={() => setParam("cat", c.id)}>{c.name}</button>
          ))}
        </div>

        {query.isLoading && page === 1 ? (
          <Skeletons count={4} height={120} />
        ) : query.isError && !items.length ? (
          <ErrorBlock error={query.error} onRetry={() => query.refetch()} />
        ) : items.length === 0 ? (
          <Empty icon={Users} title={tx("Aucun talent trouvé", "No talent found")} text={tx("Essaie un autre mot ou retire des filtres.", "Try another word or remove filters.")} />
        ) : (
          <>
            <span className="ka-small">{activeCategory ? `${activeCategory.name} · ` : ""}{tx(`${total} talent${total > 1 ? "s" : ""}`, `${total} talent${total > 1 ? "s" : ""}`)}</span>
            <div className="ka-tilegrid ka-stagger">
              {items.map((t) => <TalentTile key={t.id} talent={t} />)}
            </div>
            {hasMore && (
              <button type="button" className="ka-btn ghost block" disabled={query.isFetching} onClick={() => setPage((p) => p + 1)}>
                {query.isFetching ? tx("Chargement…", "Loading…") : tx("Voir plus", "Show more")}
              </button>
            )}
          </>
        )}
      </div>

      <Sheet open={sheet} onClose={() => setSheet(false)} title={tx("Filtres", "Filters")}>
        <div className="ka-stack">
          <div className="ka-between"><span>{tx("Disponibles uniquement", "Available only")}</span><Switch checked={onlyAvailable} onChange={(v) => setParam("dispo", v ? "1" : null)} label={tx("Disponibles uniquement", "Available only")} /></div>
          <div className="ka-between"><span>{tx("Profils vérifiés", "Verified profiles")}</span><Switch checked={onlyVerified} onChange={(v) => setParam("verif", v ? "1" : null)} label={tx("Profils vérifiés", "Verified profiles")} /></div>
          <Field id="max" label={tx("Cachet maximum (FCFA)", "Maximum fee (FCFA)")}>
            <input id="max" className="ka-input" inputMode="numeric" value={maxRate} onChange={(e) => setParam("max", e.target.value.replace(/\D/g, ""))} placeholder={tx("Sans limite", "No limit")} />
          </Field>
          <div className="ka-actions">
            <button type="button" className="ka-btn ghost" onClick={() => { const next = new URLSearchParams(params); ["dispo", "verif", "max"].forEach((k) => next.delete(k)); setParams(next, { replace: true }) }}>{tx("Effacer", "Clear")}</button>
            <button type="button" className="ka-btn main" onClick={() => setSheet(false)}>{tx("Voir les résultats", "Show results")}</button>
          </div>
        </div>
      </Sheet>
    </Screen>
  )
}
