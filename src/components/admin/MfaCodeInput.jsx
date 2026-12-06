import { useEffect, useRef } from "react"

/** Champ unique pour un code à 6 chiffres (remplissage automatique iOS/Android compris). */
export default function MfaCodeInput({ value, onChange, onComplete, disabled, autoFocus = true }) {
  const ref = useRef(null)

  useEffect(() => {
    if (autoFocus) ref.current?.focus()
  }, [autoFocus])

  return (
    <input
      ref={ref}
      type="text"
      inputMode="numeric"
      autoComplete="one-time-code"
      pattern="[0-9]*"
      maxLength={6}
      disabled={disabled}
      value={value}
      aria-label="Code à 6 chiffres"
      placeholder="••••••"
      onChange={(event) => {
        const next = event.target.value.replace(/\D/g, "").slice(0, 6)
        onChange(next)
        if (next.length === 6) onComplete?.(next)
      }}
      className="h-16 w-full rounded-2xl border border-border bg-background text-center font-heading text-3xl font-extrabold tracking-[0.5em] outline-none transition focus:border-gold/60 focus:ring-2 focus:ring-gold/25 disabled:opacity-60"
    />
  )
}
