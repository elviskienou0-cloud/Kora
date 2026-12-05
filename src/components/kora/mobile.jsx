import { Award, ChevronRight, Heart, MapPin, Star } from "lucide-react"
import { cn } from "@/lib/utils"

/*
 * Composants d'interface KORA — pensés d'abord pour le téléphone.
 * Encre, or et ivoire ; tailles tactiles ≥ 44 px ; densité d'application.
 */

export function PageHead({ eyebrow, title, subtitle, actions, className }) {
  return (
    <header className={cn("kx-pagehead", className)}>
      <div className="min-w-0">
        {eyebrow ? <p className="kx-eyebrow">{eyebrow}</p> : null}
        <h1 className="kx-title">{title}</h1>
        {subtitle ? <p className="kx-subtitle">{subtitle}</p> : null}
      </div>
      {actions ? <div className="kx-pagehead-actions">{actions}</div> : null}
    </header>
  )
}

export function SectionHead({ title, hint, actionLabel, onAction, className }) {
  return (
    <div className={cn("kx-sectionhead", className)}>
      <div className="min-w-0">
        <h2 className="kx-section-title">{title}</h2>
        {hint ? <p className="kx-section-hint">{hint}</p> : null}
      </div>
      {actionLabel && onAction ? (
        <button type="button" className="kx-linkbtn" onClick={onAction}>
          {actionLabel}
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </button>
      ) : null}
    </div>
  )
}

export function StatStrip({ items = [], className }) {
  return (
    <div className={cn("kx-statstrip", className)} style={{ "--kx-cols": Math.max(items.length, 1) }}>
      {items.map((item) => {
        const Icon = item.icon
        return (
          <div key={item.label} className="kx-stat">
            {Icon ? <Icon className="kx-stat-icon" aria-hidden="true" /> : null}
            <span className="kx-stat-value">{item.value}</span>
            <span className="kx-stat-label">{item.label}</span>
          </div>
        )
      })}
    </div>
  )
}

export function ChipRow({ children, className, label }) {
  return (
    <div className={cn("kx-chiprow", className)} role="list" aria-label={label}>
      {children}
    </div>
  )
}

export function Chip({ active, children, onClick, icon: Icon }) {
  return (
    <button type="button" role="listitem" className={cn("kx-chip", active && "is-active")} aria-pressed={!!active} onClick={onClick}>
      {Icon ? <Icon className="h-3.5 w-3.5" aria-hidden="true" /> : null}
      {children}
    </button>
  )
}

export function ListGroup({ children, className }) {
  return <div className={cn("kx-listgroup", className)}>{children}</div>
}

export function ListRow({ leading, title, subtitle, meta, trailing, onClick, className, chevron = true }) {
  const Comp = onClick ? "button" : "div"
  return (
    <Comp type={onClick ? "button" : undefined} className={cn("kx-row", onClick && "is-interactive", className)} onClick={onClick}>
      {leading ? <span className="kx-row-leading">{leading}</span> : null}
      <span className="kx-row-body">
        <span className="kx-row-title">{title}</span>
        {subtitle ? <span className="kx-row-subtitle">{subtitle}</span> : null}
        {meta ? <span className="kx-row-meta">{meta}</span> : null}
      </span>
      {trailing ? <span className="kx-row-trailing">{trailing}</span> : null}
      {onClick && chevron ? <ChevronRight className="kx-row-chevron" aria-hidden="true" /> : null}
    </Comp>
  )
}

const STATUS_TONES = {
  pending: "warn", open: "warn", en_attente: "warn", trialing: "info",
  accepted: "ok", active: "ok", completed: "ok", published: "ok", paid: "ok",
  rejected: "bad", cancelled: "bad", expired: "bad", failed: "bad", suspended: "bad",
  draft: "mute", reviewing: "info",
}

export function StatusPill({ status, children }) {
  const tone = STATUS_TONES[String(status || "").toLowerCase()] || "mute"
  return <span className={cn("kx-pill", `is-${tone}`)}>{children}</span>
}

export function EmptyBlock({ icon: Icon, title, text, action }) {
  return (
    <div className="kx-empty">
      {Icon ? <span className="kx-empty-icon"><Icon className="h-6 w-6" aria-hidden="true" /></span> : null}
      <p className="kx-empty-title">{title}</p>
      {text ? <p className="kx-empty-text">{text}</p> : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  )
}

export function Monogram({ name, src, size = 48, className }) {
  const initials = String(name || "K")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase()
  return (
    <span className={cn("kx-monogram", className)} style={{ width: size, height: size, fontSize: Math.round(size * 0.36) }}>
      {src ? <img src={src} alt="" loading="lazy" /> : initials || "K"}
    </span>
  )
}

/**
 * Vignette portrait d'un talent (grille 2 colonnes sur téléphone).
 */
export function TalentTile({ talent, onOpen, favorite, onToggleFavorite, favoriteLabel, priceLabel, perDayLabel, footer, className }) {
  const location = [talent.city, talent.country].filter(Boolean).join(", ")
  return (
    <article
      className={cn("kx-tile", className)}
      role="link"
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault()
          onOpen?.()
        }
      }}
      aria-label={talent.name}
    >
      <div className="kx-tile-media">
        {talent.avatarUrl ? (
          <img src={talent.avatarUrl} alt="" loading="lazy" />
        ) : (
          <span className="kx-tile-initials" aria-hidden="true">
            {String(talent.name || "K").split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]).join("").toUpperCase()}
          </span>
        )}
        <span className="kx-tile-shade" aria-hidden="true" />
        {onToggleFavorite ? (
          <button
            type="button"
            className={cn("kx-tile-fav", favorite && "is-on")}
            aria-label={favoriteLabel}
            aria-pressed={!!favorite}
            onClick={(event) => {
              event.stopPropagation()
              onToggleFavorite()
            }}
          >
            <Heart className="h-4 w-4" aria-hidden="true" />
          </button>
        ) : null}
        {talent.rating > 0 ? (
          <span className="kx-tile-rating">
            <Star className="h-3 w-3" aria-hidden="true" />
            {Number(talent.rating).toFixed(1)}
          </span>
        ) : null}
      </div>
      <div className="kx-tile-body">
        <p className="kx-tile-name">
          <span className="truncate">{talent.name}</span>
          {talent.verified ? <Award className="h-3.5 w-3.5 shrink-0 text-[#f5c542]" aria-label="Vérifié" /> : null}
        </p>
        {talent.role ? <p className="kx-tile-role">{talent.role}</p> : null}
        {location ? (
          <p className="kx-tile-loc">
            <MapPin className="h-3 w-3 shrink-0" aria-hidden="true" />
            <span className="truncate">{location}</span>
          </p>
        ) : null}
        <p className="kx-tile-price">
          {talent.priceText ? (
            <>
              {talent.priceText}
              {perDayLabel ? <span>{perDayLabel}</span> : null}
            </>
          ) : (
            <span className="kx-tile-onrequest">{priceLabel}</span>
          )}
        </p>
        {footer ? (
          <div className="kx-tile-footer" onClick={(event) => event.stopPropagation()} onKeyDown={(event) => event.stopPropagation()}>
            {footer}
          </div>
        ) : null}
      </div>
    </article>
  )
}

export function StickyActionBar({ children, className }) {
  return <div className={cn("kx-actionbar", className)}>{children}</div>
}
