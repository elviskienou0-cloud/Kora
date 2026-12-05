# KORA sur Android et iOS

KORA est emballé avec **Capacitor 9** : le même code React que le site devient une vraie
application Android (Play Store) et iOS (App Store). Chaque modification du site se
retrouve dans les apps après un simple `npm run mobile:sync` et une nouvelle publication.

| | Valeur |
|---|---|
| Identifiant de l'app (Android et iOS) | `online.koratalent.app` |
| Nom affiché | KORA |
| Couleur de fond / démarrage | `#0e0c08` (noir Nuit dorée) |
| Dossiers natifs | `android/` (Android Studio) et `ios/` (Xcode) |
| Icônes et écrans de démarrage | sources dans `assets/`, régénérées par `npm run mobile:assets` |

> L'identifiant `online.koratalent.app` ne peut plus changer une fois l'app publiée.

## Ce qui est déjà en place

- Projets Android et iOS générés, icônes et écrans de démarrage à toutes les tailles.
- Barre d'état adaptée au thème clair/sombre, zone de l'encoche (iPhone) respectée.
- Bouton retour Android : revient à l'écran précédent, quitte l'app depuis l'accueil.
- Liens partagés et e-mails (mot de passe oublié, invitations) pointent toujours vers
  `https://koratalent.online`, jamais vers l'adresse interne de l'app.
- Ouverture de liens dans l'app : `https://koratalent.online/talent/…` et `kora://…`
  (activation finale décrite plus bas).
- Autorisations : appareil photo et photos (photo de profil, portfolio), vibration,
  notifications (Android 13+).
- Le site devient aussi installable depuis le navigateur (manifest + icônes).

## Prérequis sur ton ordinateur

- **Node.js 24 ou plus récent** (exigé par Capacitor 9) — https://nodejs.org
- Un fichier `.env` avec `VITE_SUPABASE_URL` et `VITE_SUPABASE_PUBLISHABLE_KEY` (les mêmes que sur Vercel).
- **Android** : Android Studio (Windows, Mac ou Linux).
- **iOS** : un **Mac** avec Xcode (obligatoire, Apple ne permet pas de compiler ailleurs).

## Produire l'app Android

```bash
git pull
npm install
npm run mobile:sync        # construit le site et le copie dans android/ et ios/
npm run mobile:android     # ouvre Android Studio
```

Dans Android Studio :
1. Brancher un téléphone (mode développeur + débogage USB) et cliquer sur ▶ pour tester.
2. Pour le Play Store : **Build → Generate Signed Bundle / APK → Android App Bundle**,
   créer une clé de signature (la garder précieusement, avec son mot de passe).
3. Avant chaque nouvelle version : augmenter `versionCode` (et `versionName`)
   dans `android/app/build.gradle`.

## Produire l'app iOS (sur Mac)

```bash
npm run mobile:sync
npm run mobile:ios         # ouvre Xcode
```

Dans Xcode :
1. Cible **App → Signing & Capabilities** : choisir ton équipe Apple Developer.
2. Tester sur un iPhone branché ou un simulateur avec ▶.
3. Publier : **Product → Archive**, puis **Distribute App → App Store Connect**.

## Comptes nécessaires pour publier

| Store | Coût | Lien |
|---|---|---|
| Google Play Console | 25 $ une seule fois | https://play.google.com/console |
| Apple Developer Program | 99 $ par an | https://developer.apple.com/programs |

Les deux stores demandent : une politique de confidentialité (déjà en ligne :
`/confidentialite`), des captures d'écran, une description, et un moyen de supprimer
son compte depuis l'app (déjà présent : « Mes données »).

## Activer l'ouverture des liens koratalent.online dans l'app

À faire une fois les comptes créés :

- **Android** : copier `docs/mobile/assetlinks.json.exemple` vers
  `public/.well-known/assetlinks.json` et y mettre l'empreinte SHA-256 de la clé de
  signature (Play Console → Intégrité de l'app).
- **iOS** : copier `docs/mobile/apple-app-site-association.exemple` vers
  `public/.well-known/apple-app-site-association` (sans extension) avec ton Team ID,
  puis ajouter la capacité **Associated Domains** `applinks:koratalent.online` dans Xcode.

Ces fichiers sont servis par Vercel ; tant qu'ils ne sont pas en place, les liens
s'ouvrent simplement dans le navigateur.

## Limites actuelles

- **Notifications quand l'app est fermée** : pas encore. Il faut des notifications push
  (Firebase Cloud Messaging pour Android, APNs pour iOS) et un envoi côté serveur
  Supabase. Le son et la vibration fonctionnent quand l'app est ouverte.
- **Paiement des abonnements dans l'app iOS** : Apple impose son propre système
  d'achat pour les abonnements numériques vendus dans une app. À valider avant la
  soumission (afficher les formules sans bouton de paiement dans l'app iOS, ou passer
  par l'achat intégré Apple).
