import { useEffect, useState } from "react"
import { Link } from "react-router-dom"
import { ArrowRight, BadgeCheck, MapPin } from "lucide-react"
import { supabase } from "@/lib/supabase"
import { resolveTalentProfileMediaBatch } from "@/lib/talentMedia"
import { useI18n } from "@/i18n/kora-i18n.jsx"
import Reveal from "./Reveal.jsx"

// Profils réellement publiés, en bandeau horizontal à faire glisser.
// La section disparaît s'il n'y en a aucun.
export default function HomeTalents() {
  const { language } = useI18n()
  const en = language === "en"
  const [talents, setTalents] = useState([])

  useEffect(() => {
    let mounted = true
    const load = async () => {
      try {
        const { data, error } = await supabase
          .from("talent_profiles")
          .select("id, first_name, last_name, title, city, avatar_url, verified, categories(name), countries(name)")
          .eq("status", "published")
          .eq("is_visible", true)
          .order("updated_at", { ascending: false })
          .limit(6)
        if (error) throw error
        const resolved = await resolveTalentProfileMediaBatch(data || [])
        if (mounted) setTalents(resolved)
      } catch (error) {
        console.warn("KORA: profils publiés indisponibles", error)
        if (mounted) setTalents([])
      }
    }
    load()
    return () => { mounted = false }
  }, [])

  if (talents.length === 0) return null

  return (
    <section className="kh-section kh-talents kh-light" aria-labelledby="kh-talents-title">
      <div className="kh-container">
        <Reveal className="kh-head kh-head-split kh-head-link">
          <div>
            <p className="kh-eyebrow">{en ? "Already on KORA" : "Déjà sur KORA"}</p>
            <h2 id="kh-talents-title" className="kh-title">{en ? <>Published <em className="kh-accent">talent</em> profiles</> : <>Des profils publiés par leurs <em className="kh-accent">managers</em></>}</h2>
          </div>
          <Link to="/categories" className="kh-link">{en ? "Browse all profiles" : "Voir tous les profils"} <ArrowRight size={16} aria-hidden="true" /></Link>
        </Reveal>
        <div className="kh-talent-strip">
          {talents.map((talent, index) => {
            const name = `${talent.first_name || ""} ${talent.last_name || ""}`.trim() || (en ? "Talent" : "Talent")
            const place = [talent.city, talent.countries?.name].filter(Boolean).join(", ")
            const initials = name.split(/\s+/).map((part) => part[0]).join("").slice(0, 2).toUpperCase()
            return (
              <Reveal key={talent.id} delay={(index % 3) * 0.08}>
                <Link to={`/talent/${talent.id}`} className="kh-talent-card" data-i18n-ignore>
                  <span className="kh-talent-media">
                    {talent.avatar_url
                      ? <img src={talent.avatar_url} alt="" loading="lazy" />
                      : <span className="kh-talent-initials">{initials}</span>}
                  </span>
                  <span className="kh-talent-info">
                    <span className="kh-talent-name">{name}{talent.verified ? <BadgeCheck size={16} aria-label={en ? "Verified" : "Vérifié"} /> : null}</span>
                    <span className="kh-talent-meta">{talent.categories?.name || talent.title || ""}</span>
                    {place ? <span className="kh-talent-meta"><MapPin size={13} aria-hidden="true" />{place}</span> : null}
                  </span>
                </Link>
              </Reveal>
            )
          })}
        </div>
      </div>
    </section>
  )
}
