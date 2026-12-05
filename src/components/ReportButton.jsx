import { useEffect, useState } from "react"
import { useNavigate } from "react-router-dom"
import { Flag, FlagOff, Loader2 } from "lucide-react"
import { toast } from "sonner"

import { supabase } from "@/lib/supabase"
import { setReturnTo } from "@/lib/authReturnTo.js"
import { useAuth } from "@/lib/AuthContext"
import { useI18n } from "@/i18n/kora-i18n.jsx"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"

const REASONS = {
  fr: [
    "Profil faux ou trompeur",
    "Photos ou contenus volés",
    "Arnaque ou demande de paiement suspecte",
    "Contenu inapproprié ou offensant",
    "Harcèlement ou comportement abusif",
    "Autre",
  ],
  en: [
    "Fake or misleading profile",
    "Stolen photos or content",
    "Scam or suspicious payment request",
    "Inappropriate or offensive content",
    "Harassment or abusive behaviour",
    "Other",
  ],
}

/**
 * Bouton « Signaler » : enregistre un signalement dans la table reports.
 * La base impose l'auteur, le statut, l'anti-doublon et l'anti-spam,
 * puis prévient les administrateurs.
 */
export default function ReportButton({ targetType, targetId, redirectPath, className, variant = "ghost", size = "sm", iconOnly = false }) {
  const { user, isAuthenticated } = useAuth()
  const { language } = useI18n()
  const navigate = useNavigate()
  const en = language === "en"
  const reasons = REASONS[en ? "en" : "fr"]

  const [open, setOpen] = useState(false)
  const [reason, setReason] = useState("")
  const [description, setDescription] = useState("")
  const [sending, setSending] = useState(false)

  const authUserId = user?.authId || user?.id
  const [alreadyReported, setAlreadyReported] = useState(false)

  useEffect(() => {
    if (!authUserId || !targetId) {
      setAlreadyReported(false)
      return undefined
    }
    let mounted = true
    supabase
      .from("reports")
      .select("id")
      .eq("reporter_id", authUserId)
      .eq("target_type", targetType)
      .eq("target_id", targetId)
      .in("status", ["open", "reviewing"])
      .limit(1)
      .then(({ data }) => {
        if (mounted) setAlreadyReported(Boolean(data?.length))
      })
    return () => { mounted = false }
  }, [authUserId, targetId, targetType])

  const openDialog = () => {
    if (!isAuthenticated || !authUserId) {
      if (redirectPath) setReturnTo(redirectPath)
      toast.info(en ? "Sign in to report this profile." : "Connectez-vous pour signaler ce profil.")
      navigate("/login")
      return
    }
    if (alreadyReported) {
      toast.info(en ? "You already reported this. The KORA team is reviewing it." : "Vous avez déjà signalé ce profil. L'équipe KORA l'examine.")
      return
    }
    setOpen(true)
  }

  const submit = async (event) => {
    event.preventDefault()
    if (!reason) {
      toast.error(en ? "Choose a reason." : "Choisissez un motif.")
      return
    }
    if (reason === reasons[reasons.length - 1] && description.trim().length < 10) {
      toast.error(en ? "Describe the problem in a few words." : "Décrivez le problème en quelques mots.")
      return
    }

    setSending(true)
    const { error } = await supabase.from("reports").insert({
      reporter_id: authUserId,
      target_type: targetType,
      target_id: targetId,
      reason,
      description: description.trim() || null,
    })
    setSending(false)

    if (error) {
      if (/déjà signalé/i.test(error.message || "")) setAlreadyReported(true)
      toast.error(error.message || (en ? "The report could not be sent." : "Le signalement n'a pas pu être envoyé."))
      return
    }

    toast.success(en ? "Thank you. The KORA team will review this report." : "Merci. L'équipe KORA va examiner ce signalement.")
    setAlreadyReported(true)
    setOpen(false)
    setReason("")
    setDescription("")
  }

  return (
    <>
      <Button
        type="button"
        variant={variant}
        size={iconOnly ? "icon" : size}
        className={className}
        onClick={openDialog}
        title={alreadyReported ? (en ? "Already reported" : "Déjà signalé") : (en ? "Report" : "Signaler")}
        aria-label={alreadyReported ? (en ? "Already reported" : "Déjà signalé") : (en ? "Report this profile" : "Signaler ce profil")}
      >
        {alreadyReported ? <FlagOff className="h-4 w-4 opacity-60" /> : <Flag className="h-4 w-4" />}
        {!iconOnly && <span className={alreadyReported ? "opacity-70" : undefined}>{alreadyReported ? (en ? "Reported" : "Signalé") : (en ? "Report" : "Signaler")}</span>}
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <form onSubmit={submit} className="space-y-5">
            <DialogHeader>
              <DialogTitle>{en ? "Report this profile" : "Signaler ce profil"}</DialogTitle>
              <DialogDescription>
                {en
                  ? "Your report is confidential. The KORA team reviews every report."
                  : "Votre signalement est confidentiel. L'équipe KORA examine chaque signalement."}
              </DialogDescription>
            </DialogHeader>

            <fieldset className="space-y-2">
              <legend className="mb-1 text-sm font-semibold">{en ? "Reason" : "Motif"}</legend>
              {reasons.map((item) => (
                <label
                  key={item}
                  className={`flex cursor-pointer items-center gap-3 rounded-xl border px-3 py-2.5 text-sm transition-colors ${reason === item ? "border-gold/60 bg-gold/10" : "border-border hover:bg-muted/60"}`}
                >
                  <input
                    type="radio"
                    name="report-reason"
                    value={item}
                    checked={reason === item}
                    onChange={() => setReason(item)}
                    className="accent-[#f5c542]"
                  />
                  {item}
                </label>
              ))}
            </fieldset>

            <div className="space-y-2">
              <Label htmlFor="report-description">{en ? "Details (optional)" : "Précisions (facultatif)"}</Label>
              <Textarea
                id="report-description"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                maxLength={2000}
                rows={4}
                placeholder={en ? "What happened?" : "Que s'est-il passé ?"}
              />
            </div>

            <DialogFooter className="gap-2">
              <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={sending}>
                {en ? "Cancel" : "Annuler"}
              </Button>
              <Button type="submit" disabled={sending} className="gap-2">
                {sending && <Loader2 className="h-4 w-4 animate-spin" />}
                {en ? "Send report" : "Envoyer le signalement"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  )
}
