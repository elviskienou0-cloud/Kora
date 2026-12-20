# KORA

Plateforme de booking de talents. Burkina Faso d'abord, puis Afrique de l'Ouest.

## Stack
- React 18 + Vite, React Router, react-query
- Supabase : auth, base, RLS, Storage, Edge Functions (offre gratuite)
- Capacitor : Android (iOS prévu), appId `online.koratalent.app`
- Hébergement : Vercel

## Commandes
- `npm run dev` : serveur local
- `npm run build` : i18n + tests + lint + build + contrôle des secrets
- `npx vite build` : build seul
- `npx cap sync android` : copie le build dans le projet Android
- APK officiel : workflow `.github/workflows/android-apk.yml`, signé avec la clé définitive (secrets `KORA_RELEASE_*`), publié à chaque fusion sur main dans la release `app-android`
- Mises à jour de l'app sans réinstallation : à chaque fusion sur main, la partie web signée part dans la release `app-bundle` (`scripts/app-bundle.mjs`). Tout changement natif (plugin, permission, Capacitor, Android) impose d'augmenter `NATIVE_LEVEL` dans `KoraUpdaterPlugin.java` et un nouvel APK.

## Dossiers
- `src/pages`, `src/components` : site web
- `src/app` : app mobile (`NativeApp.jsx`, `screens/{entry,client,manager,common}`, `lib/`, `app.css` préfixe `ka-`)
- `supabase/` : migrations et fonctions
- `android/`, `ios/` : projets natifs Capacitor

## Décisions (ne pas remettre en cause)
- 3 espaces : client, manager, administration. Pas de vitrine publique, compte obligatoire.
- Admin : web uniquement, à son adresse non publique. Jamais dans l'app, l'inscription, le sitemap ou un audit SEO.
- Une seule app pour client et manager.
- Identité : noir et or, référence Instagram, FR + EN.
- Abonnement payé via SasPay, activation automatique. Les prestations se paient hors KORA.
- Essai FREE : accès aux demandes et aux notifications.
- Messagerie : texte, photos, vocaux.
- Le manager publie ses talents librement. Un rejet admin reste définitif tant qu'un admin ne le lève pas.

## Règles
- Appliquer /anti-ai-slop à tout contenu : textes FR/EN, erreurs, emails, design, code, commits, PR.
- Corrections par PR. Aucune fusion ni mise en ligne sans « fusionne » ou « publie ».
- RLS Supabase inchangées sauf demande explicite.
