import { useId } from "react"
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"

export const number = (value) => new Intl.NumberFormat("fr-FR").format(Number(value || 0))
export const money = (value) => new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 }).format(Number(value || 0))

const TONES = { turquoise: "#2ee6c5", violet: "#8b7bff", amber: "#ffb454", red: "#ff6b81", muted: "#8e97b3" }

export function Panel({ title, aside, children, className = "", labelledBy }) {
  const id = useId()
  return (
    <section className={`sa-panel ${className}`} aria-labelledby={labelledBy || id}>
      {title && (
        <div className="sa-panel-head">
          <h2 id={id}>{title}</h2>
          {aside && <span>{aside}</span>}
        </div>
      )}
      {children}
    </section>
  )
}

export function BlockState({ children, action }) {
  return (
    <div className="sa-state" role="status">
      <p>{children}</p>
      {action}
    </div>
  )
}

export function Skeleton({ height = 16, width = "100%" }) {
  return <span className="sa-skeleton block" style={{ height, width }} aria-hidden="true" />
}

export function Sparkline({ values = [], tone = "turquoise" }) {
  if (values.length < 2) return null
  const width = 96
  const height = 32
  const max = Math.max(...values)
  const min = Math.min(...values)
  const span = max - min || 1
  const points = values.map((value, index) => {
    const x = (index / (values.length - 1)) * width
    const y = max === min ? height / 2 : height - 2 - ((value - min) / span) * (height - 4)
    return `${x.toFixed(1)},${y.toFixed(1)}`
  })
  return (
    <svg className="sa-spark" viewBox={`0 0 ${width} ${height}`} aria-hidden="true" focusable="false">
      <polyline points={points.join(" ")} fill="none" stroke={TONES[tone]} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export function KpiCard({ label, value, unit, foot, tone = "turquoise", footTone, series, loading }) {
  return (
    <article className="sa-panel sa-kpi">
      <p>{label}</p>
      {loading ? (
        <div className="mt-2 space-y-2"><Skeleton height={30} width="60%" /><Skeleton height={12} width="40%" /></div>
      ) : (
        <>
          <div className="sa-figure">{value}{unit && <small>{unit}</small>}</div>
          <div className="sa-kpi-foot">
            <em className={`sa-tone-${footTone || tone}`}>{foot}</em>
            <Sparkline values={series} tone={tone} />
          </div>
        </>
      )}
    </article>
  )
}

function GrowthTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null
  const count = payload[0].value
  return <div className="sa-tooltip">{label} · {number(count)} demande{count > 1 ? "s" : ""}</div>
}

export function GrowthChart({ data }) {
  const gradientId = useId().replace(/:/g, "")
  return (
    <div className="sa-chart">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 12, right: 8, bottom: 0, left: -24 }}>
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#2ee6c5" stopOpacity={0.32} />
              <stop offset="100%" stopColor="#2ee6c5" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} stroke="rgba(148,163,214,.12)" />
          <XAxis dataKey="label" tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={16} />
          <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={40} />
          <Tooltip content={<GrowthTooltip />} cursor={{ stroke: "rgba(46,230,197,.35)" }} />
          <Area type="monotone" dataKey="count" stroke="#2ee6c5" strokeWidth={2.4} fill={`url(#${gradientId})`} activeDot={{ r: 5, fill: "#2ee6c5", stroke: "#090e1c", strokeWidth: 2 }} isAnimationActive={false} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  )
}

export function Gauge({ percent, caption, tone = "turquoise" }) {
  const radius = 54
  const circumference = 2 * Math.PI * radius
  const safe = Math.max(0, Math.min(100, Number.isFinite(percent) ? percent : 0))
  return (
    <div className="sa-gauge">
      <svg viewBox="0 0 140 140" role="img" aria-label={`${Math.round(safe)} %`}>
        <circle cx="70" cy="70" r={radius} fill="none" stroke="rgba(148,163,214,.14)" strokeWidth="11" />
        <circle cx="70" cy="70" r={radius} fill="none" stroke={TONES[tone]} strokeWidth="11" strokeLinecap="round"
          strokeDasharray={`${(safe / 100) * circumference} ${circumference}`} transform="rotate(-90 70 70)" />
        <text x="70" y="70" textAnchor="middle" dominantBaseline="central" className="sa-gauge-value">{Math.round(safe)}%</text>
      </svg>
      {caption && <p className="sa-gauge-caption">{caption}</p>}
    </div>
  )
}

export function CountryBars({ items }) {
  const total = items.reduce((sum, item) => sum + item.value, 0) || 1
  return (
    <ul className="sa-bars">
      {items.map((item, index) => {
        const share = Math.round((item.value / total) * 100)
        return (
          <li key={item.label}>
            <div className="sa-bar-label"><span>{item.label}</span><span>{share} %</span></div>
            <div className="sa-bar-track"><span style={{ width: `${share}%`, background: index % 2 ? "#8b7bff" : "#2ee6c5" }} /></div>
          </li>
        )
      })}
    </ul>
  )
}
