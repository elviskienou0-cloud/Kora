import { useEffect, useRef, useState } from "react"

// Révèle son contenu à l'entrée dans l'écran (classe .is-in). Sans animation
// si l'utilisateur préfère réduire les mouvements.
export function useInView(options = { threshold: 0.18, rootMargin: "0px 0px -40px 0px" }) {
  const ref = useRef(null)
  const [inView, setInView] = useState(false)

  useEffect(() => {
    const element = ref.current
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    if (!element || reduce || !("IntersectionObserver" in window)) {
      setInView(true)
      return undefined
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setInView(true)
        observer.disconnect()
      }
    }, options)
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  return [ref, inView]
}

export default function Reveal({ as: Tag = "div", className = "", delay = 0, children, ...rest }) {
  const [ref, inView] = useInView()
  return (
    <Tag
      ref={ref}
      className={`kh-reveal ${inView ? "is-in" : ""} ${className}`.trim()}
      style={{ "--kh-delay": `${delay}s` }}
      {...rest}
    >
      {children}
    </Tag>
  )
}
