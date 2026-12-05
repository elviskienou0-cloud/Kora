import { useState } from "react"
import { BellRing, Volume2, VolumeX } from "lucide-react"
import { toast } from "sonner"

import {
  isNotificationSoundEnabled,
  setNotificationSoundEnabled,
  testNotificationSound,
} from "@/lib/notificationSound"

function systemPermission() {
  if (typeof Notification === "undefined") return "unsupported"
  return Notification.permission
}

export default function NotificationSoundSettings() {
  const [enabled, setEnabled] = useState(() => isNotificationSoundEnabled())
  const [permission, setPermission] = useState(() => systemPermission())

  const toggle = async () => {
    const next = !enabled
    setNotificationSoundEnabled(next)
    setEnabled(next)
    if (next) await testNotificationSound()
  }

  const askPermission = async () => {
    try {
      const result = await Notification.requestPermission()
      setPermission(result)
      if (result === "granted") toast.success("Alertes activées sur cet appareil")
      else toast.info("Alertes refusées. Vous pouvez les réactiver dans les réglages du navigateur.")
    } catch {
      toast.error("Votre navigateur ne permet pas ces alertes.")
    }
  }

  return (
    <div className="kx-listgroup">
      <div className="kx-row">
        <span className="kx-row-icon">{enabled ? <Volume2 className="h-5 w-5" /> : <VolumeX className="h-5 w-5" />}</span>
        <div className="kx-row-body">
          <span className="kx-row-title">Son</span>
          <span className="kx-row-subtitle">{enabled ? "Carillon + vibration" : "Silencieux"}</span>
        </div>
        <div className="kx-row-trailing">
          {enabled ? (
            <button type="button" onClick={testNotificationSound} className="kx-chip h-8 px-3 text-xs">Tester</button>
          ) : null}
          <button
            type="button"
            role="switch"
            aria-checked={enabled}
            aria-label="Son des notifications"
            onClick={toggle}
            className={`relative h-7 w-12 rounded-full transition-colors ${enabled ? "bg-[#f5c542]" : "bg-muted"}`}
          >
            <span className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all ${enabled ? "left-6" : "left-1"}`} />
          </button>
        </div>
      </div>
      {permission === "default" ? (
        <button type="button" className="kx-row is-interactive" onClick={askPermission}>
          <span className="kx-row-icon"><BellRing className="h-5 w-5" /></span>
          <span className="kx-row-body">
            <span className="kx-row-title">Alertes quand KORA est en arrière-plan</span>
            <span className="kx-row-subtitle">Touchez pour autoriser sur cet appareil</span>
          </span>
        </button>
      ) : null}
    </div>
  )
}
