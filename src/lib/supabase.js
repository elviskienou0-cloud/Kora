import { createClient } from "@supabase/supabase-js";
import { Capacitor } from "@capacitor/core";
import { Preferences } from "@capacitor/preferences";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabasePublishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

if (!supabaseUrl || !supabasePublishableKey) {
  throw new Error("Les variables Supabase sont manquantes dans le fichier .env");
}

const SESSION_FAILURE_KEY = "kora.auth.sessionFailure";

let refreshPromise = null;
let localSignOutPromise = null;

export function isAuthError(error) {
  const message = String(error?.message || "").toLowerCase();
  const code = String(error?.code || "").toLowerCase();
  const status = Number(error?.status || 0);

  return (
    status === 401 ||
    code === "pgrst301" ||
    code === "invalid_jwt" ||
    code === "jwt_expired" ||
    code === "invalid_claim" ||
    message.includes("jwt expired") ||
    message.includes("invalid jwt") ||
    message.includes("invalid claim") ||
    message.includes("not authenticated") ||
    message.includes("session is missing") ||
    message.includes("refresh token")
  );
}

export function markSessionFailure(reason = "invalid") {
  try {
    sessionStorage.setItem(
      SESSION_FAILURE_KEY,
      JSON.stringify({ reason, at: Date.now() })
    );
  } catch {
    // Storage indisponible.
  }
}

export function consumeSessionFailure() {
  try {
    const raw = sessionStorage.getItem(SESSION_FAILURE_KEY);
    if (!raw) return null;
    sessionStorage.removeItem(SESSION_FAILURE_KEY);
    return JSON.parse(raw)?.reason || "invalid";
  } catch {
    return null;
  }
}

async function invalidateLocalSession(reason = "invalid") {
  markSessionFailure(reason);

  if (!localSignOutPromise) {
    localSignOutPromise = supabase.auth
      .signOut({ scope: "local" })
      .catch(() => null)
      .finally(() => {
        localSignOutPromise = null;
      });
  }

  await localSignOutPromise;
}

async function refreshSessionSingleFlight() {
  if (!refreshPromise) {
    refreshPromise = (async () => {
      const { data, error } = await supabase.auth.refreshSession();

      if (error || !data?.session) {
        await invalidateLocalSession("expired");
        return null;
      }

      return data.session;
    })().finally(() => {
      refreshPromise = null;
    });
  }

  return refreshPromise;
}

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Rejoue la requête avec le jeton de session actuel. Sans cela, une nouvelle
// tentative renverrait l'ancien jeton et échouerait à coup sûr.
function withAccessToken(request, accessToken) {
  const headers = new Headers(request.headers);
  if (accessToken) headers.set("Authorization", `Bearer ${accessToken}`);
  return new Request(request.clone(), { headers });
}

async function postgrestErrorCode(response) {
  try {
    const body = await response.clone().json();
    return body?.code || null;
  } catch {
    return null;
  }
}

// PGRST303 sur un jeton tout juste émis : décalage d'horloge connu des anciennes
// versions de PostgREST. Le jeton est valide, il faut seulement réessayer un peu
// plus tard. Ce n'est pas un motif de déconnexion.
const FRESH_TOKEN_RETRY_DELAYS_MS = [1500, 3000, 5000];

// Quand toutes les tentatives échouent, la panne est côté serveur et dure. On
// cesse alors de réessayer pendant 30 s pour ne pas bloquer l'écran à chaque requête.
const CLOCK_FAULT_PAUSE_MS = 30_000;
let clockFaultUntil = 0;

export function isServerClockError(error) {
  return String(error?.code || "").toUpperCase() === "PGRST303";
}

async function retryFreshToken(request, firstResponse) {
  if (Date.now() < clockFaultUntil) return firstResponse;
  let response = firstResponse;
  for (const delay of FRESH_TOKEN_RETRY_DELAYS_MS) {
    await wait(delay);
    const {
      data: { session },
    } = await supabase.auth.getSession();
    response = await fetch(withAccessToken(request, session?.access_token));
    if (response.status !== 401) return response;
    if ((await postgrestErrorCode(response)) !== "PGRST303") return response;
  }
  clockFaultUntil = Date.now() + CLOCK_FAULT_PAUSE_MS;
  return response;
}

/**
 * Lit un réglage public sans la session de l'utilisateur. La vérification de
 * maintenance ne dépend ainsi ni du jeton, ni d'une panne d'authentification.
 */
export async function fetchPublicSetting(key) {
  const url = new URL("/rest/v1/app_settings", supabaseUrl);
  url.searchParams.set("select", "value");
  url.searchParams.set("key", `eq.${key}`);
  url.searchParams.set("is_public", "eq.true");
  const response = await fetch(url, { headers: { apikey: supabasePublishableKey } });
  if (!response.ok) throw new Error(`Réglage public indisponible (${response.status})`);
  const rows = await response.json();
  return rows?.[0]?.value ?? null;
}

async function fetchWithAuthRecovery(input, init) {
  const url = typeof input === "string" ? input : input?.url || "";
  const isAuthEndpoint = url.includes("/auth/v1/");
  const request = input instanceof Request ? input.clone() : new Request(input, init);

  let response = await fetch(request.clone());

  if (isAuthEndpoint || response.status !== 401) {
    return response;
  }

  if ((await postgrestErrorCode(response)) === "PGRST303") {
    return retryFreshToken(request, response);
  }

  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (!session?.refresh_token) {
    return response;
  }

  const refreshedSession = await refreshSessionSingleFlight();

  if (!refreshedSession) {
    return response;
  }

  response = await fetch(withAccessToken(request, refreshedSession.access_token));

  if (response.status === 401) {
    if ((await postgrestErrorCode(response)) === "PGRST303") {
      return retryFreshToken(request, response);
    }
    await invalidateLocalSession("invalid");
  }

  return response;
}

// Dans l'app Android, la session est rangée dans le stockage natif (SharedPreferences),
// écrit immédiatement sur le disque. Le stockage du navigateur interne peut être vidé
// par certains optimiseurs de téléphone, ce qui déconnectait l'utilisateur à chaque ouverture.
function nativeAuthStorage() {
  const readLegacy = (key) => {
    try { return window.localStorage.getItem(key); } catch { return null; }
  };
  return {
    async getItem(key) {
      const { value } = await Preferences.get({ key });
      if (value !== null && value !== undefined) return value;
      const legacy = readLegacy(key);
      if (legacy) await Preferences.set({ key, value: legacy });
      return legacy;
    },
    async setItem(key, value) {
      await Preferences.set({ key, value });
    },
    async removeItem(key) {
      await Preferences.remove({ key });
      try { window.localStorage.removeItem(key); } catch { /* stockage indisponible */ }
    },
  };
}

const useNativeStorage =
  Capacitor.isNativePlatform() && Capacitor.isPluginAvailable("Preferences");

export const supabase = createClient(
  supabaseUrl,
  supabasePublishableKey,
  {
    auth: {
      persistSession: true,
      ...(useNativeStorage ? { storage: nativeAuthStorage() } : {}),
      autoRefreshToken: true,
      detectSessionInUrl: true,
      flowType: "pkce",
    },
    global: {
      fetch: fetchWithAuthRecovery,
    },
  }
);