import { useId } from "react"
import { Link } from "react-router-dom"

import { AFRICA_PATHS, AFRICA_VIEWBOX } from "./africaMap.js"

const formatter = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 })
export const number = (value) => formatter.format(Number(value || 0)).replace(/\u202f/g, "\u00a0")

export function safeHttpsUrl(value) {
  try {
    const url = new URL(String(value || ""))
    return url.protocol === "https:" ? url.href : null
  } catch {
    return null
  }
}

export function timeAgo(value, now = Date.now()) {
  const minutes = Math.max(0, Math.floor((now - new Date(value).getTime()) / 60_000))
  if (minutes < 1) return "À l'instant"
  if (minutes < 60) return `Il y a ${minutes} min`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `Il y a ${hours} h`
  const days = Math.floor(hours / 24)
  if (days < 31) return `Il y a ${days} j`
  return new Date(value).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" })
}

/** Le K de KORA, seul, en or. */
export function KMark({ className = "ceo-k" }) {
  const id = useId().replace(/:/g, "")
  return (
    <svg className={className} viewBox="0 0 100 106" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f8df8e" /><stop offset=".45" stopColor="#dfa62c" /><stop offset="1" stopColor="#9a6a12" />
        </linearGradient>
      </defs>
      <path fill={`url(#${id})`} d="M2 0h31v43L68 0h31L56 50l44 56H67L33 62v44H2V96l9-7V17l-9-7z" />
    </svg>
  )
}

export function Card({ title, icon: Icon, live, action, className = "", children }) {
  const id = useId()
  return (
    <section className={`ceo-card ${className}`} aria-labelledby={id}>
      <div className="ceo-card-head">
        {live && <i className="ceo-live" aria-hidden="true" />}
        {Icon && <Icon aria-hidden="true" />}
        <h2 id={id}>{title}</h2>
        {action && (action.to ? <Link to={action.to} className="ceo-more-link">{action.label} <span aria-hidden="true">→</span></Link> : action)}
      </div>
      {children}
    </section>
  )
}

export const Empty = ({ children }) => <p className="ceo-empty" role="status">{children}</p>
export const Skeleton = ({ height = 120 }) => <span className="ceo-skeleton" style={{ height }} aria-hidden="true" />

/** Courbe lissée remplie, sans axe : simple tendance des 30 derniers jours. */
export function Spark({ values, color }) {
  const id = useId().replace(/:/g, "")
  if (!values?.length) return null
  const w = 200
  const h = 36
  const min = Math.min(...values)
  const span = Math.max(...values) - min
  const pts = values.map((value, index) => [(index / Math.max(1, values.length - 1)) * w, span ? h - 3 - ((value - min) / span) * (h - 6) : h - 6])
  const line = pts.map(([x, y], index) => {
    if (!index) return `M${x},${y.toFixed(1)}`
    const [px, py] = pts[index - 1]
    const mid = ((px + x) / 2).toFixed(1)
    return `C${mid},${py.toFixed(1)} ${mid},${y.toFixed(1)} ${x.toFixed(1)},${y.toFixed(1)}`
  }).join("")
  return (
    <svg className="ceo-spark" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" aria-hidden="true" focusable="false">
      <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={color} stopOpacity=".34" /><stop offset="1" stopColor={color} stopOpacity=".05" /></linearGradient></defs>
      <path d={`${line}V${h}H0Z`} fill={`url(#${id})`} />
      <path d={line} fill="none" stroke={color} strokeWidth="1.6" vectorEffect="non-scaling-stroke" />
    </svg>
  )
}

export function Donut({ items, total }) {
  const r = 58
  const c = 2 * Math.PI * r
  let offset = 0
  return (
    <svg className="ceo-donut" viewBox="0 0 150 150" role="img" aria-label={items.map((item) => `${item.label} ${item.share} %`).join(", ")}>
      <circle cx="75" cy="75" r={r} fill="none" stroke="var(--ceo-line)" strokeWidth="29" />
      {items.filter((item) => item.value > 0).map((item) => {
        const length = (item.value / total) * c
        const arc = <circle key={item.label} cx="75" cy="75" r={r} fill="none" stroke={item.color} strokeWidth="29" strokeDasharray={`${Math.max(0, length - (item.value === total ? 0 : 1.2))} ${c}`} strokeDashoffset={-offset} transform="rotate(-90 75 75)" />
        offset += length
        return arc
      })}
      <text x="75" y="73" textAnchor="middle" className="ceo-donut-n">{number(total)}</text>
      <text x="75" y="90" textAnchor="middle" className="ceo-donut-l">Total</text>
    </svg>
  )
}

export function AfricaMap({ shares }) {
  const top = Math.max(1, ...Object.values(shares))
  return (
    <svg className="ceo-map" viewBox={AFRICA_VIEWBOX} aria-hidden="true" focusable="false">
      {AFRICA_PATHS.map(([code, d], index) => (
        <path key={`${code}${index}`} d={d} fill={shares[code] ? `rgb(214 150 20 / ${(0.35 + 0.65 * (shares[code] / top)).toFixed(2)})` : "var(--ceo-land)"} stroke="var(--ceo-card)" strokeWidth=".8" />
      ))}
    </svg>
  )
}

export function Rocket() {
  const id = useId().replace(/:/g, "")
  return (
    <svg className="ceo-rocket" viewBox="0 0 120 120" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fff0b4" /><stop offset=".5" stopColor="#eab536" /><stop offset="1" stopColor="#8f5f0c" /></linearGradient>
      </defs>
      <g transform="rotate(42 60 60)" fill={`url(#${id})`}>
        <path d="M60 4c17 14 23 34 20 58l-6 16H46l-6-16C37 38 43 18 60 4z" />
        <path d="M39 50 24 68v22l18-13zM81 50l15 18v22L78 77zM49 82h22l-3 8H52z" />
        <path d="M60 118c-8-8-9-16-7-24h14c2 8 1 16-7 24z" fill="#ff9d1f" />
        <circle cx="60" cy="40" r="10" fill="#17130a" /><circle cx="60" cy="40" r="6" fill="#4b3a12" />
      </g>
    </svg>
  )
}
