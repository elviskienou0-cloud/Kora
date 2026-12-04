import { useEffect, useState } from "react"
import { Link } from "react-router-dom"
import { supabase } from "@/lib/supabase"
import { getCategoryIcon } from "@/lib/categoryIcons"
import { APP_PARAMS } from "@/lib/app-params"
import { useI18n } from "@/i18n/kora-i18n.jsx"

// Bandeau défilant des catégories réellement actives en base.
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
  const loop = [...categories, ...categories]

  return (
    <section className="kh-marquee" aria-label={language === "en" ? "Talent categories" : "Catégories de talents"}>
      <div className="kh-marquee-track">
        {loop.map((category, index) => {
          const Icon = getCategoryIcon(category.icon || APP_PARAMS.categories.find((item) => item.id === category.slug)?.icon)
          return (
            <Link
              key={category.id + "-" + index}
              to={`/categories?category=${encodeURIComponent(category.slug)}`}
              className="kh-marquee-item"
              tabIndex={index >= categories.length ? -1 : 0}
              aria-hidden={index >= categories.length}
            >
              <Icon size={18} aria-hidden="true" />{String(category.name || "").trim()}
            </Link>
          )
        })}
      </div>
    </section>
  )
}
