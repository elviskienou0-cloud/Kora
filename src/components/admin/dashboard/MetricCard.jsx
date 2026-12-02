export default function MetricCard({ icon: Icon, label, value, note, trend }) {
  return (
    <section className="flex min-h-admin-card-height min-w-0 items-center gap-3 rounded-[10px] border border-admin-border bg-admin-panel px-3.5 py-3 text-admin-ink">
      <span className="grid h-admin-icon-size w-admin-icon-size shrink-0 place-items-center rounded-full bg-admin-icon-bg text-admin-gold">
        <Icon className="h-[27px] w-[27px]" strokeWidth={2.2} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-admin-label leading-5 text-admin-ink">{label}</p>
        <div className="mt-0.5 flex flex-wrap items-baseline gap-x-2">
          <strong className="text-admin-metric font-bold leading-8 tabular-nums">{value}</strong>
          {trend ? <span className={`text-xs font-semibold ${trend.startsWith("-") ? "text-red-600" : "text-emerald-600"}`}>{trend}</span> : null}
        </div>
        <p className="mt-1 truncate text-admin-caption text-admin-muted">{note}</p>
      </div>
    </section>
  )
}
