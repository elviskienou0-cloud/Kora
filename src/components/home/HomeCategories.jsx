import { useEffect, useState } from "react"
import { Link } from "react-router-dom"
import { ArrowRight } from "lucide-react"
import { supabase } from "@/lib/supabase"
import { getCategoryIcon } from "@/lib/categoryIcons"
import { APP_PARAMS } from "@/lib/app-params"
import { useI18n } from "@/i18n/kora-i18n.jsx"

// Catégories réellement actives en base : compteur à gauche, deux rangées
// qui défilent en sens opposés à droite.
export default function HomeCategories() {
  const { language } = useI18n()
  const [categories, setCategories] = useState([])

  useEffect(() => {
    let mounted = true
    supabase
      .from("categories")
      .select("id, slug, name, icon")
      .eq("is_active", true)
      .order("name", { ascending: true })
      .then(({ data, error }) => {
        if (!mounted) return
        if (error) console.warn("KORA: catégories indisponibles", error)
        setCategories(error ? [] : (data || []))
      })
    return () => { mounted = false }
  }, [])

  if (categories.length === 0) return null
  const en = language === "en"
  const half = Math.ceil(categories.length / 2)
  const rows = [categories.slice(0, half), categories.slice(half).length ? categories.slice(half) : categories]

  return (
    <section className="kh-cats" aria-label={en ? "Talent categories" : "Catégories de talents"}>
      <div className="kh-container kh-cats-grid">
        <div className="kh-cats-intro">
          <strong className="kh-cats-count">{categories.length}</strong>
          <p>{en ? "talent categories open on KORA" : "catégories de talents ouvertes sur KORA"}</p>
          <Link to="/categories" className="kh-link">{en ? "See them all" : "Toutes les voir"} <ArrowRight size={16} aria-hidden="true" /></Link>
        </div>
        <div className="kh-cats-rows">
          {rows.map((row, rowIndex) => {
            const loop = [...row, ...row]
            return (
              <div className={`kh-marquee-track${rowIndex === 1 ? " is-reverse" : ""}`} key={rowIndex}>
                {loop.map((category, index) => {
                  const Icon = getCategoryIcon(category.icon || APP_PARAMS.categories.find((item) => item.id === category.slug)?.icon)
                  const copy = index >= row.length
                  return (
                    <Link
                      key={category.id + "-" + index}
                      to={`/categories?category=${encodeURIComponent(category.slug)}`}
                      className="kh-marquee-item"
                      tabIndex={copy ? -1 : 0}
                      aria-hidden={copy}
                    >
                      <Icon size={18} aria-hidden="true" />{String(category.name || "").trim()}
                    </Link>
                  )
                })}
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
