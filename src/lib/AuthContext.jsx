import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  useRef,
} from "react"

import {
  supabase,
  consumeSessionFailure,
  isAuthError,
  isServerClockError,
  markSessionFailure,
} from "@/lib/supabase"

const AuthContext = createContext(null)

const AUTH_USER_CACHE_KEY = "kora-auth-user-cache"

function readCachedUser() {
  try {
    const raw = sessionStorage.getItem(AUTH_USER_CACHE_KEY)
    if (!raw) return null
    const cached = JSON.parse(raw)
    return cached && cached.authId ? cached : null
  } catch {
    return null
  }
}

function writeCachedUser(value) {
  try {
    if (value) {
      sessionStorage.setItem(AUTH_USER_CACHE_KEY, JSON.stringify(value))
    } else {
      sessionStorage.removeItem(AUTH_USER_CACHE_KEY)
    }
  } catch {
    // Le cache est seulement une optimisation d'affichage.
  }
}

const PUBLIC_ROLES = ["client", "manager"]

const SERVER_UNAVAILABLE_MESSAGE =
  "Le service KORA est momentanément indisponible. Vos identifiants ne sont pas en cause : réessayez dans quelques minutes."
const PROFILE_UNAVAILABLE_MESSAGE =
  "Impossible de charger votre profil KORA. Vérifiez votre connexion internet puis réessayez."

// Reprises au démarrage quand le réseau ou le serveur ne répond pas.
const SESSION_RETRY_DELAYS_MS = [2000, 5000]

const ALL_ROLES = [
  "client",
  "manager",
  "admin",
  "dan",
]

function isValidRole(role) {
  return ALL_ROLES.includes(
    String(role || "").trim().toLowerCase()
  )
}

function normalizeProfile(profile) {
  if (!profile) return null

  const rawRole = String(profile.role || "")
    .trim()
    .toLowerCase()
  // Ancienne valeur, conservée en base jusqu'à la migration renommage_role_dan.
  const normalizedRole = rawRole === "superadmin" ? "dan" : rawRole

  if (!isValidRole(normalizedRole)) {
    console.error("Rôle KORA invalide :", profile.role)
    return null
  }

  return {
    ...profile,
    role: normalizedRole,
  }
}

function getAuthErrorMessage(error, action = "login") {
  const message = String(error?.message || "").trim()
  const lower = message.toLowerCase()
  const code = String(error?.code || "").trim().toLowerCase()
  const status = Number(error?.status || 0)

  if (
    code === "invalid_credentials" ||
    lower.includes("invalid login credentials") ||
    lower.includes("invalid credentials")
  ) {
    return action === "register"
      ? "Impossible de créer ce compte avec ces identifiants. Vérifiez l'adresse email et réessayez."
      : "Email ou mot de passe incorrect. Si vous avez oublié votre mot de passe, utilisez « Mot de passe oublié ? »."
  }

  if (
    code === "email_not_confirmed" ||
    lower.includes("email not confirmed") ||
    lower.includes("email_not_confirmed")
  ) {
    return "Votre adresse email n'est pas encore confirmée. Vérifiez votre boîte mail ou utilisez le renvoi de confirmation."
  }

  if (
    code === "user_banned" ||
    lower.includes("user is banned") ||
    lower.includes("banned")
  ) {
    return "Ce compte est temporairement bloqué. Contactez l'administration KORA."
  }

  if (
    code === "over_request_rate_limit" ||
    lower.includes("rate limit") ||
    lower.includes("too many requests")
  ) {
    return "Trop de tentatives. Attendez quelques minutes avant de réessayer."
  }

  if (
    code === "weak_password" ||
    lower.includes("password should be at least") ||
    lower.includes("password is too weak")
  ) {
    return "Le mot de passe est trop faible. Utilisez au moins 12 caractères."
  }

  if (
    code === "signup_disabled" ||
    lower.includes("signups not allowed") ||
    lower.includes("signup is disabled")
  ) {
    return "Les inscriptions sont temporairement désactivées sur KORA."
  }

  if (
    code === "email_provider_disabled" ||
    lower.includes("email provider")
  ) {
    return "La connexion par email est temporairement indisponible. Réessayez plus tard ou contactez KORA."
  }

  if (
    lower.includes("failed to fetch") ||
    lower.includes("networkerror") ||
    lower.includes("network error")
  ) {
    return "Impossible de joindre KORA. Vérifiez votre connexion internet puis réessayez."
  }

  if (
    lower.includes("apikey") ||
    lower.includes("api key") ||
    lower.includes("jwt")
  ) {
    return SERVER_UNAVAILABLE_MESSAGE
  }

  if (action === "register" && status === 422) {
    return "Les informations d'inscription sont invalides. Vérifiez l'email et les informations saisies."
  }

  if (!message) {
    return action === "register"
      ? "Impossible de créer le compte. Vérifiez les informations saisies puis réessayez."
      : "Connexion impossible. Vérifiez votre connexion internet puis réessayez."
  }

  return message
}

/**
 * Version publique de la traduction des erreurs Auth.
 * Peut être utilisée par d'autres composants de KORA.
 */
export function describeAuthError(error) {
  return getAuthErrorMessage(error, "login")
}

async function fetchProfile(userId) {
  if (!userId) return null

  const { data, error } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", userId)
    .maybeSingle()

  if (error) {
    console.error("Erreur chargement profil KORA :", {
      message: error.message,
      code: error.code,
      status: error.status,
      details: error.details,
      hint: error.hint,
    })

    if (isAuthError(error)) {
      throw error
    }

    throw new Error(
      isServerClockError(error) ? SERVER_UNAVAILABLE_MESSAGE : PROFILE_UNAVAILABLE_MESSAGE
    )
  }

  return normalizeProfile(data)
}

function buildUser(profile, authUser) {
  if (!profile || !authUser) return null

  return {
    ...profile,
    authId: authUser.id,
    email: authUser.email || profile.email || "",
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => readCachedUser())
  const [session, setSession] = useState(null)
  const [authStatus, setAuthStatus] = useState("INITIALIZING")
  const [authError, setAuthError] = useState(null)

  // Références synchrones utilisées par le listener Supabase sans
  // recréer l'abonnement à chaque rendu.
  const userRef = useRef(user)
  const sessionRef = useRef(session)
  userRef.current = user
  sessionRef.current = session

  const handleInvalidSession = useCallback(async (reason = "invalid") => {
    const status =
      reason === "expired"
        ? "SESSION_EXPIRED"
        : "SESSION_INVALID"

    markSessionFailure(reason)
    setUser(null)
    writeCachedUser(null)
    setSession(null)
    setAuthError(
      reason === "expired"
        ? "Votre session a expiré. Veuillez vous reconnecter."
        : "Votre session n'est plus valide. Veuillez vous reconnecter."
    )
    setAuthStatus(status)

    try {
      await supabase.auth.signOut({ scope: "local" })
    } catch {
      // L'état local reste invalide.
    }
  }, [])

  const login = useCallback(async ({ email, password }) => {
    const cleanEmail = String(email || "")
      .trim()
      .toLowerCase()

    if (!cleanEmail || !password) {
      throw new Error(
        "Veuillez renseigner votre email et votre mot de passe."
      )
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      throw new Error(
        "Veuillez saisir une adresse email valide."
      )
    }

    if (password.length < 6) {
      throw new Error(
        "Le mot de passe doit contenir au moins 6 caractères."
      )
    }

    const { data, error } =
      await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password,
      })

    if (error) {
      console.error(
        "KORA Supabase signInWithPassword :",
        {
          message: error.message,
          status: error.status,
          code: error.code,
        }
      )

      throw new Error(
        getAuthErrorMessage(error, "login")
      )
    }

    if (!data?.session || !data?.user) {
      throw new Error(
        "Connexion impossible pour le moment. Réessayez dans quelques instants."
      )
    }

    if (!data?.user) {
      throw new Error(
        "Connexion impossible pour le moment. Réessayez dans quelques instants."
      )
    }

    try {
      const profile = await fetchProfile(data.user.id)

      if (!profile) {
        await handleInvalidSession("invalid")
        throw new Error(
          "Connexion réussie, mais votre profil KORA est introuvable ou votre rôle n'est pas autorisé."
        )
      }

      const fullUser = buildUser(profile, data.user)

      if (!fullUser) {
        await supabase.auth.signOut({ scope: "local" })

        throw new Error(
          "Impossible de finaliser votre session KORA."
        )
      }

      setSession(data.session)
      setUser(fullUser)
      writeCachedUser(fullUser)
      setAuthError(null)
      setAuthStatus("AUTHENTICATED")

      return fullUser
    } catch (error) {
      if (error?.message?.includes("profil KORA est introuvable")) {
        throw error
      }

      console.error(
        "Erreur finalisation connexion KORA :",
        error
      )

      await supabase.auth.signOut({ scope: "local" })

      throw new Error(
        error?.message ||
          "Connexion réussie, mais impossible de charger votre profil KORA."
      )
    }
  }, [handleInvalidSession])

  const register = useCallback(
    async ({
      email,
      password,
      firstName,
      lastName,
      role,
      acceptedTerms = false,
      acceptedPrivacy = false,
      marketingConsent = false,
    }) => {
      const normalizedRole = String(role || "")
        .trim()
        .toLowerCase()

      if (!PUBLIC_ROLES.includes(normalizedRole)) {
        throw new Error(
          "Type de compte invalide. Choisissez Client ou Manager."
        )
      }

      const cleanEmail = String(email || "")
        .trim()
        .toLowerCase()

      const cleanFirstName = String(firstName || "").trim()
      const cleanLastName = String(lastName || "").trim()

      if (!cleanEmail || !password) {
        throw new Error(
          "L'email et le mot de passe sont obligatoires."
        )
      }

      if (
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(
          cleanEmail
        )
      ) {
        throw new Error(
          "Veuillez saisir une adresse email valide."
        )
      }

      if (password.length < 12) {
        throw new Error(
          "Le mot de passe doit contenir au moins 12 caractères."
        )
      }

      if (!cleanFirstName || !cleanLastName) {
        throw new Error(
          "Le prénom et le nom sont obligatoires."
        )
      }

      const name =
        `${cleanFirstName} ${cleanLastName}`.trim()

      const { data, error } =
        await supabase.auth.signUp({
          email: cleanEmail,
          password,
          options: {
            // Après confirmation, revenir sur le domaine canonique KORA.
            // Supabase échange automatiquement le code PKCE au chargement.
            emailRedirectTo: "https://koratalent.online/auth/callback",
            data: {
              name,
              first_name: cleanFirstName,
              last_name: cleanLastName,
              role: normalizedRole,
              accepted_terms: Boolean(acceptedTerms),
              accepted_privacy: Boolean(acceptedPrivacy),
              marketing_consent: Boolean(marketingConsent),
              kora_public_registration: true,
            },
          },
        })

      if (error) {
        console.error("KORA Supabase signUp :", {
          message: error.message,
          status: error.status,
          code: error.code,
        })

        throw new Error(
          getAuthErrorMessage(error, "register")
        )
      }

      if (!data?.user) {
        throw new Error(
          "Inscription impossible pour le moment. Réessayez dans quelques instants."
        )
      }

      if (!data.session) {
        return {
          pendingEmailConfirmation: true,
          email: cleanEmail,
        }
      }

      let profile = null

      for (let attempt = 0; attempt < 5; attempt += 1) {
        profile = await fetchProfile(data.user.id)

        if (profile) {
          break
        }

        await new Promise((resolve) => {
          setTimeout(resolve, 250)
        })
      }

      if (!profile) {
        await supabase.auth.signOut({ scope: "local" })

        throw new Error(
          "Votre compte a été créé, mais votre profil KORA n'a pas pu être créé automatiquement. Reconnectez-vous dans quelques instants ou contactez KORA."
        )
      }

      if (!PUBLIC_ROLES.includes(profile.role)) {
        await supabase.auth.signOut({ scope: "local" })

        throw new Error(
          "Le rôle du compte est invalide. Contactez l'administration KORA."
        )
      }

      const fullUser = buildUser(
        profile,
        data.user
      )

      if (!fullUser) {
        await supabase.auth.signOut({ scope: "local" })

        throw new Error(
          "Impossible de finaliser votre session KORA."
        )
      }

      setSession(data.session)
      setUser(fullUser)
      writeCachedUser(fullUser)
      setAuthError(null)
      setAuthStatus("AUTHENTICATED")

      return fullUser
    },
    []
  )

  const refreshProfile = useCallback(async () => {
    if (!user?.authId) {
      throw new Error("Utilisateur non connecté.")
    }

    const profile = await fetchProfile(user.authId)
    if (!profile) {
      throw new Error("Impossible de recharger votre profil KORA.")
    }

    const authUser = sessionRef.current?.user || {
      id: user.authId,
      email: user.email || "",
    }
    const refreshedUser = buildUser(profile, authUser)

    if (!refreshedUser) {
      throw new Error("Impossible de synchroniser votre profil KORA.")
    }

    setUser(refreshedUser)
    writeCachedUser(refreshedUser)
    return refreshedUser
  }, [user])

  const logout = useCallback(async () => {
    const { error } =
      await supabase.auth.signOut({
        scope: "local",
      })

    if (error) {
      throw new Error(error.message)
    }

    setUser(null)
    writeCachedUser(null)
    setSession(null)
    setAuthError(null)
    setAuthStatus("UNAUTHENTICATED")
  }, [])

  const updateUser = useCallback(
    async (patch = {}) => {
      if (!user?.authId) {
        throw new Error("Utilisateur non connecté.")
      }

      const {
        role,
        id,
        authId,
        created_at,
        updated_at,
        ...safePatch
      } = patch

      const { data, error } = await supabase
        .from("profiles")
        .update(safePatch)
        .eq("id", user.authId)
        .select("*")
        .single()

      if (error) {
        if (isAuthError(error)) {
          await handleInvalidSession("invalid")
          throw new Error(
            "Votre session n'est plus valide. Veuillez vous reconnecter."
          )
        }

        throw new Error(error.message)
      }

      const normalizedProfile =
        normalizeProfile(data)

      if (!normalizedProfile) {
        throw new Error(
          "Le profil retourné contient un rôle invalide."
        )
      }

      const updatedUser = {
        ...normalizedProfile,
        authId: user.authId,
        email: user.email || "",
      }

      setUser(updatedUser)
      writeCachedUser(updatedUser)

      return updatedUser
    },
    [handleInvalidSession, user]
  )

  useEffect(() => {
    let mounted = true

    async function loadSession(nextSession, event = "INITIAL_SESSION", attempt = 0) {
      if (!mounted) return

      if (!nextSession?.user) {
        const failureReason = consumeSessionFailure()

        setUser(null)
        writeCachedUser(null)
        setSession(null)
        setAuthError(
          failureReason === "expired"
            ? "Votre session a expiré. Veuillez vous reconnecter."
            : failureReason === "invalid"
            ? "Votre session n'est plus valide. Veuillez vous reconnecter."
            : null
        )
        setAuthStatus(
          failureReason === "expired"
            ? "SESSION_EXPIRED"
            : failureReason === "invalid"
            ? "SESSION_INVALID"
            : "UNAUTHENTICATED"
        )
        return
      }

      // Un renouvellement de token Supabase peut se produire lorsque
      // l'onglet redevient actif. Ce n'est pas un rechargement de KORA.
      // On conserve immédiatement l'interface et la page courante au lieu
      // d'afficher l'écran global "Chargement..." pour tous les rôles.
      setSession(nextSession)
      setAuthError(null)

      if (event === "TOKEN_REFRESHED") {
        setAuthStatus("AUTHENTICATED")

        // Le token a été renouvelé sans changement d'utilisateur.
        // Il est inutile de recharger le profil et de remonter toute
        // l'application simplement parce que l'utilisateur revient sur
        // l'onglet KORA.
        return
      }

      // SIGNED_IN / USER_UPDATED peuvent aussi être émis lorsque
      // l'onglet redevient actif. Si KORA connaît déjà l'utilisateur,
      // cette notification ne justifie jamais un écran "Chargement...".
      // La vérification complète reste réservée au démarrage réel.
      if (
        (event === "SIGNED_IN" || event === "USER_UPDATED") &&
        userRef.current &&
        sessionRef.current &&
        sessionRef.current.user?.id === nextSession?.user?.id
      ) {
        setAuthStatus("AUTHENTICATED")
        setUser((currentUser) => {
          if (!currentUser) return currentUser

          const nextEmail =
            nextSession?.user?.email ||
            currentUser.email ||
            ""

          const updatedUser = {
            ...currentUser,
            email: nextEmail,
          }

          writeCachedUser(updatedUser)
          return updatedUser
        })
        return
      }

      setAuthStatus("INITIALIZING")

      try {
        const {
          data: { user: verifiedUser },
          error: userError,
        } = await supabase.auth.getUser()

        if (userError || !verifiedUser) {
          if (isAuthError(userError)) {
            await handleInvalidSession("invalid")
            return
          }

          throw userError || new Error("Utilisateur introuvable.")
        }

        const profile = await fetchProfile(verifiedUser.id)

        if (!mounted) return

        if (!profile) {
          await handleInvalidSession("invalid")
          return
        }

        const fullUser = buildUser(profile, verifiedUser)

        if (!fullUser) {
          await handleInvalidSession("invalid")
          return
        }

        setSession(nextSession)
        setUser(fullUser)
        writeCachedUser(fullUser)
        setAuthError(null)
        setAuthStatus("AUTHENTICATED")
      } catch (error) {
        console.error(
          "Erreur synchronisation session KORA :",
          error
        )

        if (isAuthError(error)) {
          await handleInvalidSession("invalid")
          return
        }

        // La session enregistrée reste valable : on réessaie avant de renvoyer
        // l'utilisateur vers la connexion (réseau mobile lent, serveur en pause).
        const delay = event === "INITIAL_SESSION" ? SESSION_RETRY_DELAYS_MS[attempt] : 0
        if (mounted && delay) {
          await new Promise((resolve) => setTimeout(resolve, delay))
          if (mounted) await loadSession(nextSession, event, attempt + 1)
          return
        }

        if (mounted) {
          setUser(null)
          writeCachedUser(null)
          setSession(null)
          setAuthError(
            error?.message ||
              "Impossible de synchroniser votre session KORA."
          )
          setAuthStatus("AUTH_ERROR")
        }
      }
    }

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(
      (event, nextSession) => {
        if (!mounted) return

        setTimeout(() => {
          if (!mounted) return

          if (event === "SIGNED_OUT") {
            void loadSession(null, event)
            return
          }

          if (
            event === "INITIAL_SESSION" ||
            event === "SIGNED_IN" ||
            event === "TOKEN_REFRESHED" ||
            event === "USER_UPDATED"
          ) {
            void loadSession(nextSession, event)
            return
          }

          if (event === "PASSWORD_RECOVERY") {
            setSession(nextSession || null)
            setAuthStatus(
              nextSession
                ? "AUTHENTICATED"
                : "UNAUTHENTICATED"
            )
          }
        }, 0)
      }
    )

    return () => {
      mounted = false
      subscription.unsubscribe()
    }
  }, [handleInvalidSession])

  const value = {
    user,
    session,
    authStatus,
    authError,
    isLoading:
      authStatus === "INITIALIZING" ||
      authStatus === "REFRESHING",
    isAuthenticated:
      Boolean(user) &&
      (authStatus === "AUTHENTICATED" ||
        (authStatus === "INITIALIZING" && Boolean(session) === false)),
    login,
    register,
    logout,
    updateUser,
    refreshProfile,
    handleInvalidSession,
  }

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)

  if (!context) {
    throw new Error(
      "useAuth must be used within AuthProvider"
    )
  }

  return context
}