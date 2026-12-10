import { Link } from "react-router-dom"
import { BadgeCheck, Briefcase, Clapperboard, Code2, Footprints, Landmark, Laugh, Megaphone, Music, Palette, PartyPopper, Shirt, Sparkles, Star, Trophy, UtensilsCrossed } from "lucide-react"

import { getVisibleDailyRate } from "@/lib/talentRate"
import { formatMoney, talentName, useTx } from "./tx"
import { Avatar } from "./ui"

function initialsOf(t) {
  return talentName(t).split(/\s+/).slice(0, 2).map((p) => p[0]?.toUpperCase()).join("")
}

export function talentMeta(t) {
  return [t?.categories?.name || t?.title, t?.city].filter(Boolean).join(" · ")
}

export function TalentFeature({ talent }) {
  const { tx, language } = useTx()
  const rate = getVisibleDailyRate(talent)
  const img = talent.cover_url || talent.avatar_url
  return (
    <Link to={`/talent/${talent.id}`} className="ka-feature">
      {img ? <img src={img} alt="" loading="lazy" /> : <span className="ka-ph-initials" aria-hidden="true">{initialsOf(talent)}</span>}
      {talent.verified && <span className="ka-pill new">{tx("Vérifié", "Verified")}</span>}
      <span className="ka-overline" style={{ color: "var(--ka-on-media-soft)" }}>{talentMeta(talent)}</span>
      <span style={{ fontFamily: "Sora, Inter, sans-serif", fontWeight: 700, fontSize: 24, letterSpacing: "-0.02em", lineHeight: 1.15 }} className="ka-ellipsis">{talentName(talent)}</span>
      {rate != null && <span style={{ fontSize: 15, color: "var(--ka-on-media-soft)", marginTop: 2 }}>{tx("À partir de", "From")} {formatMoney(rate, talent.currency, language)}</span>}
    </Link>
  )
}

export function TalentTile({ talent }) {
  const img = talent.avatar_url || talent.cover_url
  const rating = Number(talent.rating || 0)
  return (
    <Link to={`/talent/${talent.id}`} className="ka-tile">
      <span className="ka-tile-media">
        {img ? <img src={img} alt="" loading="lazy" /> : <span className="ka-ph-initials" aria-hidden="true">{initialsOf(talent)}</span>}
      </span>
      <span className="ka-row" style={{ gap: 4 }}>
        <span style={{ fontWeight: 600, fontSize: 15 }} className="ka-ellipsis">{talentName(talent)}</span>
        {talent.verified && <BadgeCheck size={15} className="ka-ic-gold" style={{ flexShrink: 0 }} />}
      </span>
      <span className="ka-row" style={{ gap: 6, fontSize: 13, color: "var(--ka-muted)" }}>
        <span className="ka-ellipsis">{talentMeta(talent)}</span>
        {rating > 0 && <span className="ka-row" style={{ gap: 3, flexShrink: 0, color: "var(--ka-text)" }}><Star size={12} fill="currentColor" className="ka-ic-gold" />{rating.toFixed(1).replace(".", ",")}</span>}
      </span>
    </Link>
  )
}

export function TalentStory({ talent }) {
  return (
    <Link to={`/talent/${talent.id}`} className="ka-story">
      <Avatar src={talent.avatar_url} name={talentName(talent)} size={64} ring />
      <span className="ka-ellipsis">{talent.first_name || talentName(talent)}</span>
    </Link>
  )
}

export function TalentRow({ talent, right = null, to }) {
  return (
    <Link to={to || `/talent/${talent.id}`} className="ka-card tap ka-row">
      <Avatar src={talent.avatar_url} name={talentName(talent)} size={52} ring />
      <span className="ka-grow" style={{ display: "flex", flexDirection: "column", gap: 3 }}>
        <span style={{ fontWeight: 600 }} className="ka-ellipsis">{talentName(talent)}</span>
        <span className="ka-small ka-ellipsis">{talentMeta(talent)}</span>
      </span>
      {right}
    </Link>
  )
}

const CAT_ICONS = [
  [/musi|chant|artiste|son|dj/i, Music], [/dans/i, Footprints], [/mode|mannequin|beaut/i, Shirt],
  [/humou|com[ée]d|divert/i, Laugh], [/sport/i, Trophy], [/gastro|traiteur|cuisin/i, UtensilsCrossed],
  [/photo|vid[ée]o|cin[ée]|film|audiovis/i, Clapperboard], [/[ée]v[ée]nement|anim/i, PartyPopper],
  [/culture|tradition/i, Landmark], [/design|graph|art/i, Palette], [/d[ée]velop|tech|code/i, Code2],
  [/marketing|influen|contenu|r[ée]seau/i, Megaphone], [/finance|business|conseil/i, Briefcase],
]
/** Icône d'une catégorie d'après son nom. */
export function categoryIcon(name = "") {
  const found = CAT_ICONS.find(([re]) => re.test(name))
  return found ? found[1] : Sparkles
}
