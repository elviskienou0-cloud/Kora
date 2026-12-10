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

// « Pop » court : la note monte vite puis s'éteint en ~0,13 s.
function playPop(context, start, volume) {
  const oscillator = context.createOscillator()
  const gainNode = context.createGain()
  oscillator.type = "sine"
  oscillator.frequency.setValueAtTime(380, start)
  oscillator.frequency.exponentialRampToValueAtTime(920, start + 0.05)
  gainNode.gain.setValueAtTime(0.0001, start)
  gainNode.gain.exponentialRampToValueAtTime(volume, start + 0.006)
  gainNode.gain.exponentialRampToValueAtTime(0.0001, start + 0.13)
  oscillator.connect(gainNode)
  gainNode.connect(context.destination)
  oscillator.start(start)
  oscillator.stop(start + 0.15)
  oscillator.addEventListener("ended", () => {
    oscillator.disconnect()
    gainNode.disconnect()
  })
}

/**
 * Son de notification KORA : un « pop » bref, et une vibration courte
 * quand l'appareil le permet.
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
      navigator.vibrate(40)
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
    playPop(context, now, 0.6)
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