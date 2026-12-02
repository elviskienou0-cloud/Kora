import { cn } from "@/lib/utils.js"

export default function DashboardPanel({ title, icon: Icon, children, className, action }) {
  return (
    <section className={cn("min-w-0 rounded-admin-card border border-admin-border bg-admin-panel p-4 text-admin-ink", className)}>
      <div className="mb-3 flex min-h-6 items-center justify-between gap-2">
        <h2 className="flex min-w-0 items-center gap-2 text-admin-panel font-bold leading-tight">
          <Icon className="h-[19px] w-[19px] shrink-0 text-admin-gold" strokeWidth={2.2} />
          <span className="truncate">{title}</span>
        </h2>
        {action}
      </div>
      {children}
    </section>
  )
}
