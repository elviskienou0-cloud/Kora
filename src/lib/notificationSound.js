let audioContext = null

const STORAGE_KEY = "kora_notification_sound_enabled"

function getAudioContext() {
  if (typeof window === "undefined") {
    return null
  }

  const AudioContext =
    window.AudioContext || window.webkitAudioContext

  if (!AudioContext) {
    console.warn("AudioContext n'est pas supporté par ce navigateur.")
    return null
  }

  if (!audioContext) {
    audioContext = new AudioContext()
  }

  return audioContext
}

export function isNotificationSoundEnabled() {
  if (typeof window === "undefined") {
    return true
  }

  const stored = localStorage.getItem(STORAGE_KEY)

  return stored !== "false"
}

export function setNotificationSoundEnabled(enabled) {
  if (typeof window === "undefined") {
    return
  }

  localStorage.setItem(STORAGE_KEY, String(enabled))
}

export async function enableNotificationSound() {
  const context = getAudioContext()

  if (!context) {
    return false
  }

  try {
    if (context.state === "suspended") {
      await context.resume()
    }

    return context.state === "running"
  } catch (error) {
    console.warn(
      "Impossible d'activer le son des notifications :",
      error
    )

    return false
  }
}

let lastPlayedAt = 0

function playTone(context, frequency, start, duration, volume) {
  const oscillator = context.createOscillator()
  const gainNode = context.createGain()
  oscillator.type = "sine"
  oscillator.frequency.setValueAtTime(frequency, start)
  gainNode.gain.setValueAtTime(0.0001, start)
  gainNode.gain.exponentialRampToValueAtTime(volume, start + 0.015)
  gainNode.gain.exponentialRampToValueAtTime(0.0001, start + duration)
  oscillator.connect(gainNode)
  gainNode.connect(context.destination)
  oscillator.start(start)
  oscillator.stop(start + duration + 0.02)
  oscillator.addEventListener("ended", () => {
    oscillator.disconnect()
    gainNode.disconnect()
  })
}

/**
 * Carillon KORA à deux notes (bien audible sur haut-parleur de téléphone)
 * + vibration courte quand l'appareil le permet.
 */
export async function playNotificationSound() {
  if (!isNotificationSoundEnabled()) {
    return
  }

  // Évite les doublons si plusieurs écouteurs reçoivent le même évènement.
  const nowMs = Date.now()
  if (nowMs - lastPlayedAt < 800) return
  lastPlayedAt = nowMs

  try {
    if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
      navigator.vibrate([90, 60, 90])
    }
  } catch {
    // vibration non disponible
  }

  const context = getAudioContext()

  if (!context) {
    return
  }

  try {
    if (context.state === "suspended") {
      await context.resume()
    }

    if (context.state !== "running") {
      console.warn(
        "Le son est bloqué par le navigateur. Touchez d'abord la page."
      )
      return
    }

    const now = context.currentTime
    playTone(context, 987.77, now, 0.22, 0.45)        // si
    playTone(context, 1318.51, now + 0.16, 0.38, 0.4) // mi aigu
  } catch (error) {
    console.warn(
      "Impossible de jouer le son de notification :",
      error
    )
  }
}

/**
 * Les navigateurs (surtout sur téléphone) bloquent le son tant que
 * l'utilisateur n'a pas touché la page : on débloque au premier geste.
 */
export function unlockNotificationSoundOnFirstGesture() {
  if (typeof window === "undefined") return () => {}

  const events = ["pointerdown", "touchstart", "keydown"]
  const unlock = async () => {
    const ok = await enableNotificationSound()
    if (ok) {
      // Joue un son muet pour finir de déverrouiller iOS.
      try {
        const context = getAudioContext()
        const buffer = context.createBuffer(1, 1, 22050)
        const source = context.createBufferSource()
        source.buffer = buffer
        source.connect(context.destination)
        source.start(0)
      } catch {
        // rien
      }
      events.forEach((name) => window.removeEventListener(name, unlock, true))
    }
  }

  events.forEach((name) => window.addEventListener(name, unlock, { capture: true, passive: true }))
  return () => events.forEach((name) => window.removeEventListener(name, unlock, true))
}

export async function testNotificationSound() {
  await enableNotificationSound()
  await playNotificationSound()
}