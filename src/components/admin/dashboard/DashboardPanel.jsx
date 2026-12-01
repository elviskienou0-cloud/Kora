import { cn } from "@/lib/utils.js"

export default function DashboardPanel({ title, icon: Icon, children, className }) {
  return (
    <section className={cn("min-w-0 rounded-[10px] border border-[#e5e5e5] bg-white p-4 text-[#17191f]", className)}>
      <h2 className="mb-3 flex min-h-6 items-center gap-2 text-[15px] font-bold leading-tight">
        <Icon className="h-[19px] w-[19px] shrink-0 text-[#d99b16]" strokeWidth={2.2} />
        <span>{title}</span>
      </h2>
      {children}
    </section>
  )
}
